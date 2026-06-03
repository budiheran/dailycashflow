export const calculateIncome = (transactionData) =>
  transactionData
    .filter((transaction) => transaction.type === "income")
    .reduce((totalIncome, transaction) => totalIncome + Number(transaction.amount), 0);

export const calculateExpense = (transactionData) =>
  transactionData
    .filter((transaction) => transaction.type === "expense")
    .reduce((totalExpense, transaction) => totalExpense + Number(transaction.amount), 0);

export const calculateBalance = (transactionData) =>
  calculateIncome(transactionData) - calculateExpense(transactionData);
