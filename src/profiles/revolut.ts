import { BankProfile, Transaction } from "../types";

export const revolutProfile: BankProfile = {
    name: 'Revolut',
    detectionRegex: /revolut_*.csv$/, // Match files with "revolut.csv"
    comments: ["Revolut"],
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
            if (headers !== "Type	Produit	Date de début	Date de fin	Description	Montant	Frais	Devise	État") {
                console.error("The CSV file does not have the expected column order");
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
