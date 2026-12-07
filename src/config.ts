// src/config.ts
import * as fs from 'fs';
import * as path from 'path';
import type { SesterceConfig, GroupConfig, CategoriesConfig } from './types';

const DEFAULT_GROUP_CONFIG: GroupConfig = {
  members: ['You'],
  defaultPayer: 'You',
  splitRatios: { You: 1 },
  currency: 'EUR',
  defaultCategory: 'General',
  defaultComment: '',
  defaultTags: '',
  dateFormat: 'DD/MM/YYYY',
};

const DEFAULT_CATEGORIES_CONFIG: CategoriesConfig = {
  categories: []
};

const DEFAULT_CONFIG: SesterceConfig = {
  defaultGroup: 'default',
  groups: {
    default: DEFAULT_GROUP_CONFIG,
  },
};

export function loadConfig(): { group: GroupConfig; config: SesterceConfig, categoriesConfig: CategoriesConfig | undefined } {
  const configPath = path.join(__dirname, './../sesterce.groups.json');
  const categoryConfigPath = path.join(__dirname, './../sesterce.categories.json');
  let config: SesterceConfig = DEFAULT_CONFIG;
  let categoriesConfig: CategoriesConfig = DEFAULT_CATEGORIES_CONFIG;

  try {
    if (fs.existsSync(configPath)) {
      const configFile = fs.readFileSync(configPath, 'utf-8');
      config = JSON.parse(configFile) as SesterceConfig;
    }
  } catch (err) {
    console.warn('⚠️ No sesterce.groups.json found or invalid. Using defaults.');
  }

  try {
    if (fs.existsSync(categoryConfigPath)) {
      const categoryConfigFile = fs.readFileSync(categoryConfigPath, 'utf-8');
      categoriesConfig = JSON.parse(categoryConfigFile) as CategoriesConfig;
    }
  } catch (err) {
    console.warn('⚠️ No sesterce.categories.json found or invalid. Using defaults.');
  }

  if (!config.groups[config.defaultGroup]) {
    console.warn(`⚠️ Default group "${config.defaultGroup}" not found. Using "default".`);
    config.defaultGroup = 'default';
    config.groups.default = DEFAULT_GROUP_CONFIG;
  }

  return {
    group: config.groups[config.defaultGroup],
    config: config,
    categoriesConfig,
  };
}

// Helper: Format date
export function formatDate(dateStr: string, dateFormat: 'DD/MM/YYYY' | 'YYYYMMDD'): string {
  if (dateFormat === 'YYYYMMDD') {
    if (dateStr.length===8) {
      //assume ok
      return dateStr;
    }
    const [day, month, year] = dateStr.split('/');
    return `${year}${month.padStart(2, '0')}${day.padStart(2, '0')}`;
  }
  return dateStr;
}

export function categorizer(description: string, categoriesConfig: CategoriesConfig | undefined): string | undefined {
  if (!categoriesConfig) return undefined;
  console.log("------------------");
  console.log("looking for: ", description, " * ", description.length);
  const c = categoriesConfig.categories.find(category => {
    let k = category.match.some(matcher => {
      const result = description.toUpperCase().includes(matcher.toUpperCase());
      console.log("value: ", result, "mathcr: ", matcher.toUpperCase(), " * ", matcher.length);
      return result;
    });
    return k;
  })?.name;
  console.log("name: ", c)
  return c;
}