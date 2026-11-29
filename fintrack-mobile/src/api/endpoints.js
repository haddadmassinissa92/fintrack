// src/api/endpoints.js
//
// Un petit wrapper par route de l'API : les écrans n'écrivent jamais d'URL.

import { api } from './client';

const data = (promise) => promise.then((response) => response.data);

// Statistiques du mois (month = 1 à 12)
export const fetchStats = (month, year) =>
  data(api.get('/transactions/stats', { params: { month, year } }));

// Liste paginée : { transactions, total, page, totalPages, hasMore }
export const fetchTransactions = (params) => data(api.get('/transactions', { params }));
export const createTransaction = (body) => data(api.post('/transactions', body));
export const updateTransaction = (id, body) => data(api.put(`/transactions/${id}`, body));
export const deleteTransaction = (id) => data(api.delete(`/transactions/${id}`));
export const fetchInsights = (month, year) =>
  data(api.get('/transactions/insights', { params: { month, year } }));
export const fetchRecurring = () => data(api.get('/recurring'));

// Catégories de transactions
export const fetchCategories = () => data(api.get('/categories'));
export const createCategory = (body) => data(api.post('/categories', body));
export const updateCategory = (id, body) => data(api.put(`/categories/${id}`, body));
export const removeCategory = (id) => data(api.delete(`/categories/${id}`));

// Profil et sécurité du compte
export const updateProfile = (body) => data(api.put('/auth/profile', body));
export const updatePassword = (body) => data(api.put('/auth/password', body));
export const updateCurrency = (currency) => data(api.put('/auth/currency', { currency }));
export const exportAccountData = () => data(api.get('/auth/export-data', { responseType: 'text' }));
export const setupTwoFactor = () => data(api.post('/auth/2fa/setup'));
export const enableTwoFactor = (token) => data(api.post('/auth/2fa/enable', { token }));
export const disableTwoFactor = (body) => data(api.post('/auth/2fa/disable', body));

// Comptes personnels et partage
export const fetchSharedAccounts = () => data(api.get('/accounts'));
export const fetchActiveAccount = () => data(api.get('/accounts/active'));
export const previewAccountMember = (email) => data(api.post('/accounts/preview', { email }));
export const createAccountShare = (body) => data(api.post('/accounts', body));
export const removeAccountShare = (id) => data(api.delete(`/accounts/${id}`));

// Comptes avec leur solde calculé
export const fetchWallets = () => data(api.get('/wallets'));
export const createWallet = (body) => data(api.post('/wallets', body));
export const updateWallet = (id, body) => data(api.put(`/wallets/${id}`, body));
export const removeWallet = (id) => data(api.delete(`/wallets/${id}`));
export const transferBetweenWallets = (body) => data(api.post('/wallets/transfer', body));

export const fetchBudgets = (month, year) => data(api.get('/budgets', { params: { month, year } }));
export const saveBudget = (category, monthlyLimit) =>
  data(api.post('/budgets', { category, monthlyLimit }));
export const removeBudget = (id) => data(api.delete(`/budgets/${id}`));
export const fetchBudgetPlan = () => data(api.get('/budget-plan'));

export const fetchGoals = () => data(api.get('/goals'));
export const createGoal = (body) => data(api.post('/goals', body));
// amount négatif = retrait
export const contributeToGoal = (id, amount) =>
  data(api.put(`/goals/${id}/contribute`, { amount }));
export const removeGoal = (id) => data(api.delete(`/goals/${id}`));

// Dettes et remboursements
export const fetchDebts = () => data(api.get('/debts'));
export const createDebt = (body) => data(api.post('/debts', body));
export const addDebtPayment = (id, body) => data(api.post(`/debts/${id}/payments`, body));
export const removeDebtPayment = (debtId, paymentId) =>
  data(api.delete(`/debts/${debtId}/payments/${paymentId}`));
export const removeDebt = (id) => data(api.delete(`/debts/${id}`));

// Transactions récurrentes
export const createRecurring = (body) => data(api.post('/recurring', body));
export const updateRecurring = (id, body) => data(api.put(`/recurring/${id}`, body));
export const toggleRecurring = (id) => data(api.put(`/recurring/${id}/toggle`));
export const removeRecurring = (id) => data(api.delete(`/recurring/${id}`));
export const processRecurring = () => data(api.post('/recurring/process'));

// Rapports mensuels et annuels
export const fetchMonthComparison = (month, year) =>
  data(api.get('/transactions/comparison', { params: { month, year } }));
export const fetchAnnualReport = (year) =>
  data(api.get('/transactions/annual-report', { params: { year } }));
