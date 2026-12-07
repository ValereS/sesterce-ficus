// src/index.ts
import * as fs from 'fs';
import * as path from 'path';
import pdf from 'pdf-parse';
import { loadConfig, formatDate, categorizer } from './config';
import { banquePostaleProfile } from './profiles/banque-postale';
import type { BankProfile, CategoriesConfig, CategoryConfig, GroupConfig, Transaction } from './types';
import { edenredPlusProfile } from './profiles/edenred-plus';

const DEFAULT_OUTPUT_DIR = 'output';
const DEFAULT_OUTPUT_SUFFIX = '_sesterce-fiscus';

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('❌ Usage: node dist/index.js <path/to/statement.pdf>');
    process.exit(1);
  }

  let outputDir = DEFAULT_OUTPUT_DIR;
  let outputSuffix = DEFAULT_OUTPUT_SUFFIX;

  const filePath = args[0];
  const fileExtension = path.extname(filePath);

  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--output-dir' && args[i + 1]) {
      outputDir = args[i + 1];
      i++;
    } else if (args[i] === '--suffix' && args[i + 1]) {
      outputSuffix = args[i + 1];
      i++;
    }
  }

  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    process.exit(1);
  }

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
    console.log(`📁 Created directory: ${outputDir}/`);
  }


  let text;
  let profile;
  if (fileExtension === '.pdf') {

    console.log(`📊 Processing PDF file: ${filePath}`);

    text = await extractTextFromPDF(filePath);
    profile = banquePostaleProfile;
  } else if (fileExtension === '.csv') {
    console.log(`📊 Processing CSV file: ${filePath}`);
    text = extractTextFromCSV(filePath);
    profile = edenredPlusProfile;
  } else {
    console.error(`❌ Unsupported file type: ${fileExtension}`);
    process.exit(1);
  }

  // const text = await extractTextFromPDF(pdfPath);
  // const profile = banquePostaleProfile;
  console.log(`🏦 Detected bank profile: ${profile.name}`);

  const { group, categoriesConfig } = loadConfig();
  console.log(`👥 Group Members: ${group.members.join(', ')}`);
  console.log(`💰 Default Payer: ${group.defaultPayer}`);
  console.log(`📊 Split Ratios:`, group.splitRatios);

  const transactions = profile.parseTransactions(text);
  if (transactions.length === 0) {
    console.error('❌ No transactions found.');
    process.exit(1);
  }

  const pdfBasename = path.basename(filePath, path.extname(filePath));
  const csvFilename = `${pdfBasename}${outputSuffix}.csv`;
  const outputPath = path.join(outputDir, csvFilename);

  const csv = generateSesterceCSV(transactions, group, categoriesConfig, profile);
  fs.writeFileSync(outputPath, csv);

  console.log(`✅ CSV generated: ${outputPath}`);
}

async function extractTextFromPDF(pdfPath: string): Promise<string> {
  const dataBuffer = fs.readFileSync(pdfPath);
  const data = await pdf(dataBuffer);
  return data.text;
}

function extractTextFromCSV(csvPath: string): string[] {
  const rawData = fs.readFileSync(csvPath, "utf-8");
  const lines = rawData.split(/\r?\n/);
  return lines.filter(line => line?.length > 0);
}

function generateSesterceCSV(transactions: Transaction[], group: GroupConfig, categoriesConfig: CategoriesConfig | undefined, profile?: BankProfile): string {
  const { members, defaultPayer, splitRatios, currency, defaultCategory, defaultComment, defaultTags, dateFormat } = group;
  const { comments = [], tags = [] } = profile ?? {};

  // Add "BqPt" to comment if this is Banque Postale
  // const comment = profileName === 'Banque Postale' ? `${defaultComment} BanquePostale`.trim() : defaultComment;

  // Calculate total ratio for splits
  const totalRatio = Object.values(splitRatios).reduce((sum, ratio) => sum + ratio, 0);

  // Define column order
  const columnOrder = [
    'Date', 'Title',
    ...members.map(m => `Paid by ${m}`),
    ...members.map(m => `Paid for ${m}`),
    'Currency', 'Category', 'Exchange Rate', 'Comment', 'Tags'
  ];

  const baseComment = [defaultComment, ...comments].filter(c => c?.length);

  const baseTags = [defaultTags, ...tags].filter(c => c?.length);

  const csvData = transactions.map((t) => {
    const row: Record<string, string> = {
      Date: dateFormat === 'YYYYMMDD' ? formatDate(t.date, dateFormat) : t.date,
      Title: t.description,
      Currency: currency,
      Category: categorizer(t.description, categoriesConfig) ?? defaultCategory,
      'Exchange Rate': '1.00',
      Comment: baseComment.join(", "),
      Tags: baseTags.join(", "),
    };

    // Paid by: Only defaultPayer gets the full amount
    members.forEach(member => {
      row[`Paid by ${member}`] = member === defaultPayer ? Math.abs(t.amount).toFixed(2) : '0.00';
    });

    // Paid for: Apply split ratios from config
    members.forEach(member => {
      let ratio = splitRatios[member] || 0;
      console.error("member, ratio", member, t.shares, ratio, totalRatio);
      // shares = split ratio override
      // only works for 2 memebers
      if (t.shares != null) {
        if (member === defaultPayer) {
          console.info('tralala');
          ratio = t.shares;
        } else {
          ratio = totalRatio - t.shares;
        }
      }

      if (ratio > 0 && totalRatio > 0) {
        const amountForMember = (Math.abs(t.amount) * ratio) / totalRatio;
        row[`Paid for ${member}`] = amountForMember.toFixed(2);
      } else {
        row[`Paid for ${member}`] = '0.00';
      }
      // }

    });

    return columnOrder.map(col => row[col]);
  });

  return [
    columnOrder.join(';'),
    ...csvData.map(row => row.join(';'))
  ].join('\n');
}

main().catch((err) => console.error('❌ Error:', err.message));
