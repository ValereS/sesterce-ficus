import { BankProfile, Transaction } from "../types";

export const edenredPlusProfile: BankProfile = {
    name: 'Edenred-plus',
    detectionRegex: /edenred_*.csv$/, // Match files ending with "edenred.csv"
    comments: ["TR, Edenred"],
    tags: ["TR"],


    parseTransactions: (text: string | string[], groupConfig?: {
        members: string[];
        defaultPayer: string;
        splitRatios: Record<string, number>;
    }): Transaction[] => {
        const transactions: Transaction[] = [];

        const lines = Array.isArray(text) ? text : [text];

        let headers: string | null = null;
        if (headers === null) {
            headers = lines[0]; // Assuming CSV files use comma as a delimiter
            if (headers !== "Date;Description;Amount;Shares") {
                console.error("The CSV file does not have the expected column order: date, description, amount.");
                return transactions;
            }
        }

        console.info("lines", lines)

        for (const line of lines.slice(1)) {
            const columns = line.split(";");
            const hasShares = columns[3]?.length;
            transactions.push({
                date: columns[0],
                description: columns[1],
                amount: Number(columns[2].replace(",",".")),
                isCredit: Number(columns[2].replace(",",".")) > 0,
                ...(hasShares && {shares: Number(columns[3]) })
            });
        }
        console.log(`Read ${transactions.length} transactions from ${text}`);
        console.info(transactions);

        return transactions;
    },
};
