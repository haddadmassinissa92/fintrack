"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Download,
  Upload,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Receipt,
  PiggyBank,
  CreditCard,
  Repeat,
  ArrowRight,
  BarChart3,
} from "lucide-react";
import ImportTransactions from "@/components/ImportTransactions";
import { useAuthStore } from "@/store/useAuthStore";
import { useTransactionStore } from "@/store/useTransactionStore";
import Navbar from "@/components/Navbar";
import StatsCards from "@/components/StatsCards";
import CategoryChart from "@/components/CategoryChart";
import TrendChart from "@/components/TrendChart";
import BalanceChart from "@/components/BalanceChart";
import SavingsGoals from "@/components/SavingsGoals";
import BudgetTracker from "@/components/BudgetTracker";
import RecurringTransactions from "@/components/RecurringTransactions";
import BudgetPlanCard from "@/components/BudgetPlanCard";
import TransactionList from "@/components/TransactionList";
import TransactionForm, { type TransactionData } from "@/components/TransactionForm";
import TransactionFilters, { type Filters } from "@/components/TransactionFilters";
import UndoToasts from "@/components/UndoToasts";
import UpcomingBills from "@/components/UpcomingBills";
import InsightsCards from "@/components/InsightsCards";
import Debts from "@/components/Debts";
import WalletBar from "@/components/WalletBar";
import AnalyticsReports from "@/components/AnalyticsReports";
import SharedAccountBanner, { type ActiveAccount } from "@/components/SharedAccountBanner";
import { useAccountStore } from "@/store/useAccountStore";
import { useWalletStore } from "@/store/useWalletStore";

type TabType = "apercu" | "transactions" | "budgets" | "dettes" | "abonnements" | "analyses";

export default function DashboardPage() {
  const router = useRouter();
  const { authUser, isCheckingAuth, checkAuth } = useAuthStore();
  const { activeOwnerId, activeError, getActive, switchTo } = useAccountStore();
  // Le store est un fichier .js non typé : sans cette précision, TypeScript
  // infère `null` et refuse tout accès aux champs de `active`
  const active = useAccountStore((state: any) => state.active) as ActiveAccount | null;
  const activeWalletId = useWalletStore((state: any) => state.activeWalletId) as string | null;
  const {
    transactions,
    stats,
    categories,
    getTransactions,
    loadMoreTransactions,
    hasMore,
    isLoadingMore,
    getStats,
    getCategories,
    exportTransactions,
  } = useTransactionStore();

  const [activeTab, setActiveTab] = useState<TabType>("apercu");
  const [showForm, setShowForm] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<TransactionData | null>(null);
  const [formInitialType, setFormInitialType] = useState<"dépense" | "revenu">("dépense");
  const [showImport, setShowImport] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    search: "",
    type: "",
    category: "",
    minAmount: "",
    maxAmount: "",
    startDate: "",
    endDate: "",
    sortBy: "date",
    sortOrder: "desc",
  });

  // Raccourcis PWA (voir app/manifest.ts) : /dashboard?add=expense ou
  // ?add=income ouvre directement le formulaire d'ajout. On lit
  // window.location plutôt que useSearchParams, qui imposerait d'entourer
  // la page d'un <Suspense> pour que le build Next.js passe. Le paramètre
  // est retiré de l'URL aussitôt, pour qu'un rechargement ne rouvre pas
  // le formulaire.
  useEffect(() => {
    const add = new URLSearchParams(window.location.search).get("add");
    if (add === "expense" || add === "income") {
      setFormInitialType(add === "income" ? "revenu" : "dépense");
      setShowForm(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  // Mois actuellement consulté — par défaut le mois en cours. Naviguer
  // vers un mois passé ne supprime ni ne réinitialise rien : ça change
  // simplement la période affichée, exactement comme changer les filtres
  // de la liste de transactions (qui supportent déjà month/year côté API).
  const today = new Date();
  const [viewedMonth, setViewedMonth] = useState(today.getMonth() + 1);
  const [viewedYear, setViewedYear] = useState(today.getFullYear());
  const isCurrentMonth =
    viewedMonth === today.getMonth() + 1 && viewedYear === today.getFullYear();

  const goToPrevMonth = () => {
    if (viewedMonth === 1) {
      setViewedMonth(12);
      setViewedYear((y) => y - 1);
    } else {
      setViewedMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (isCurrentMonth) return; // jamais naviguer dans le futur
    if (viewedMonth === 12) {
      setViewedMonth(1);
      setViewedYear((y) => y + 1);
    } else {
      setViewedMonth((m) => m + 1);
    }
  };

  const goToToday = () => {
    setViewedMonth(today.getMonth() + 1);
    setViewedYear(today.getFullYear());
  };

  const monthLabel = new Date(viewedYear, viewedMonth - 1, 1).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  });

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Compte partagé consulté : on a besoin de sa devise avant d'afficher le
  // moindre montant. Pour son propre compte, rien à charger.
  useEffect(() => {
    if (activeOwnerId) getActive();
  }, [activeOwnerId, getActive]);

  useEffect(() => {
    if (!isCheckingAuth && !authUser) {
      router.replace("/login");
    }
  }, [authUser, isCheckingAuth, router]);

  useEffect(() => {
    if (authUser) {
      getStats({ month: viewedMonth, year: viewedYear });
      getCategories();
    }
  }, [authUser, getStats, getCategories, viewedMonth, viewedYear]);

  // Rejoue la recherche à chaque changement de filtre, avec une courte
  // pause après la frappe (debounce) pour ne pas interroger le serveur à
  // chaque lettre tapée dans le champ de recherche
  useEffect(() => {
    if (!authUser) return;
    const timeout = setTimeout(() => {
      getTransactions({
        ...filters,
        wallet: activeWalletId || "",
        month: viewedMonth,
        year: viewedYear,
      });
    }, 300);
    return () => clearTimeout(timeout);
  }, [authUser, filters, activeWalletId, viewedMonth, viewedYear, getTransactions]);

  if (isCheckingAuth || !authUser || (activeOwnerId && !active && !activeError)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-zinc-400 text-sm">Chargement...</p>
      </div>
    );
  }

  // Compte partagé dont les infos n'ont pas pu être chargées (réseau, serveur) :
  // sans la devise de son propriétaire, afficher ses montants avec la nôtre
  // serait FAUX. On préfère un écran d'erreur à des chiffres mal étiquetés.
  if (activeOwnerId && !active) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-sm text-zinc-500">
          Impossible de charger ce compte partagé pour le moment.
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => getActive()}
            className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-4 py-2 text-sm"
          >
            Réessayer
          </button>
          <button
            onClick={() => switchTo(null)}
            className="bg-accent-600 hover:bg-accent-700 text-white rounded-lg px-4 py-2 text-sm font-medium"
          >
            Revenir à mon compte
          </button>
        </div>
      </div>
    );
  }

  // Un compte partagé s'affiche dans la devise de son PROPRIÉTAIRE : ses
  // montants sont enregistrés dans cette devise, pas dans celle du visiteur.
  const currency = (active?.isShared ? active.currency : authUser.currency) || "DZD";

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <SharedAccountBanner active={active} onLeave={() => switchTo(null)} />

        {/* En-tête avec message et bouton d'action principal */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold">Bonjour {authUser.username} 👋</h1>
            <p className="text-sm text-zinc-500">
              {isCurrentMonth
                ? "Voici un aperçu de votre mois en cours"
                : `Vue d'ensemble de ${monthLabel}`}
            </p>
          </div>
          <button
            onClick={() => {
              setFormInitialType("dépense");
              setShowForm(true);
            }}
            className="flex items-center gap-1.5 bg-accent-600 hover:bg-accent-700 text-white rounded-full px-4 py-2 text-sm font-medium transition"
          >
            <Plus size={16} strokeWidth={2.5} />
            Ajouter une transaction
          </button>
        </div>

        {/* Barre des Portefeuilles & Comptes */}
        <WalletBar currency={currency} />

        {/* Sélecteur de mois & barre d'onglets ergonomique */}
        <div className="flex flex-col gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-3">
          {/* Navigation par onglets avec retour à la ligne automatique */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setActiveTab("apercu")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                activeTab === "apercu"
                  ? "bg-accent-600 text-white shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <LayoutDashboard size={15} />
              Aperçu
            </button>

            <button
              onClick={() => setActiveTab("transactions")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                activeTab === "transactions"
                  ? "bg-accent-600 text-white shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <Receipt size={15} />
              Transactions
            </button>

            <button
              onClick={() => setActiveTab("budgets")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                activeTab === "budgets"
                  ? "bg-accent-600 text-white shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <PiggyBank size={15} />
              Budgets & Épargne
            </button>

            <button
              onClick={() => setActiveTab("dettes")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                activeTab === "dettes"
                  ? "bg-accent-600 text-white shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <CreditCard size={15} />
              Dettes
            </button>

            <button
              onClick={() => setActiveTab("abonnements")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                activeTab === "abonnements"
                  ? "bg-accent-600 text-white shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <Repeat size={15} />
              Abonnements
            </button>

            <button
              onClick={() => setActiveTab("analyses")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                activeTab === "analyses"
                  ? "bg-accent-600 text-white shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <BarChart3 size={15} />
              Analyses & Rapports
            </button>
          </div>

          {/* Navigation temporelle (mois) - ligne dédiée avec retour à la ligne propre */}
          <div className="flex items-center justify-between sm:justify-start gap-2 pt-1 border-t border-zinc-100 dark:border-zinc-800/60">
            <div className="flex items-center gap-2">
              <button
                onClick={goToPrevMonth}
                aria-label="Mois précédent"
                className="p-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-500 hover:text-accent-600 transition"
              >
                <ChevronLeft size={16} strokeWidth={2} />
              </button>
              <span className="text-sm font-semibold capitalize min-w-[130px] text-center text-zinc-800 dark:text-zinc-200">
                {monthLabel}
              </span>
              <button
                onClick={goToNextMonth}
                disabled={isCurrentMonth}
                aria-label="Mois suivant"
                className="p-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-500 hover:text-accent-600 transition disabled:opacity-30 disabled:hover:text-zinc-500"
              >
                <ChevronRight size={16} strokeWidth={2} />
              </button>
              {!isCurrentMonth && (
                <button
                  onClick={goToToday}
                  className="text-xs font-medium text-accent-600 hover:underline ml-1 px-2 py-0.5 rounded bg-accent-50 dark:bg-accent-950/40"
                >
                  Aujourd&apos;hui
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* ONGLET 1 : APERÇU GÉNÉRAL (Stats, Alertes, Graphiques) */}
        {/* ======================================================== */}
        {activeTab === "apercu" && (
          <div className="space-y-6">
            {stats && (
              <StatsCards
                totalIncome={stats.totalIncome}
                totalExpense={stats.totalExpense}
                balance={stats.balance}
                incomeChange={stats.incomeChange}
                expenseChange={stats.expenseChange}
                balanceChange={stats.balanceChange}
                currency={currency}
              />
            )}

            <UpcomingBills currency={currency} categories={categories.all} />
            <InsightsCards currency={currency} categories={categories.all} />

            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CategoryChart
                  data={stats.byCategory}
                  currency={currency}
                  categories={categories.all}
                />
                <TrendChart data={stats.monthlyTrend} currency={currency} />
              </div>
            )}

            {stats && <BalanceChart data={stats.balanceTrend} currency={currency} />}

            {/* Aperçu rapide des dernières transactions */}
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold">Dernières transactions</h3>
                  <p className="text-xs text-zinc-500">Aperçu récent de votre compte</p>
                </div>
                <button
                  onClick={() => setActiveTab("transactions")}
                  className="flex items-center gap-1 text-xs text-accent-600 hover:underline font-medium"
                >
                  Voir tout ({transactions.length})
                  <ArrowRight size={13} />
                </button>
              </div>
              <TransactionList
                transactions={transactions.slice(0, 5)}
                currency={currency}
                categories={categories.all}
                onEdit={(t) => setEditingTransaction(t as unknown as TransactionData)}
              />
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* ONGLET 2 : TRANSACTIONS (Filtres, Import/Export, Liste)  */}
        {/* ======================================================== */}
        {activeTab === "transactions" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-semibold text-lg">Toutes les transactions</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowImport(true)}
                  className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 hover:text-accent-600 border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 transition"
                >
                  <Upload size={13} strokeWidth={2} />
                  Importer
                </button>
                <button
                  onClick={() => exportTransactions("csv")}
                  className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 hover:text-accent-600 border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 transition"
                >
                  <Download size={13} strokeWidth={2} />
                  CSV
                </button>
                <button
                  onClick={() => exportTransactions("pdf")}
                  className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 hover:text-accent-600 border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 transition"
                >
                  <Download size={13} strokeWidth={2} />
                  PDF
                </button>
              </div>
            </div>

            <TransactionFilters filters={filters} onChange={setFilters} categories={categories} />

            <TransactionList
              transactions={transactions}
              currency={currency}
              categories={categories.all}
              onEdit={(t) => setEditingTransaction(t as unknown as TransactionData)}
            />

            {hasMore && (
              <div className="flex justify-center mt-4">
                <button
                  onClick={() => loadMoreTransactions()}
                  disabled={isLoadingMore}
                  className="text-sm text-zinc-600 dark:text-zinc-300 hover:text-accent-600 border border-zinc-300 dark:border-zinc-700 rounded-lg px-4 py-2 transition disabled:opacity-50"
                >
                  {isLoadingMore ? "Chargement..." : "Charger plus"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* ONGLET 3 : BUDGETS & ÉPARGNE                             */}
        {/* ======================================================== */}
        {activeTab === "budgets" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SavingsGoals currency={currency} />
              <BudgetTracker currency={currency} month={viewedMonth} year={viewedYear} />
            </div>
            <BudgetPlanCard currency={currency} />
          </div>
        )}

        {/* ======================================================== */}
        {/* ONGLET 4 : DETTES                                        */}
        {/* ======================================================== */}
        {activeTab === "dettes" && (
          <div>
            <Debts currency={currency} />
          </div>
        )}

        {/* ======================================================== */}
        {/* ONGLET 5 : ABONNEMENTS & TRANSACTIONS RÉCURRENTES        */}
        {/* ======================================================== */}
        {activeTab === "abonnements" && (
          <div>
            <RecurringTransactions currency={currency} />
          </div>
        )}

        {/* ======================================================== */}
        {/* ONGLET 6 : ANALYSES & RAPPORTS AVANCÉS                   */}
        {/* ======================================================== */}
        {activeTab === "analyses" && (
          <div>
            <AnalyticsReports
              currentMonth={viewedMonth}
              currentYear={viewedYear}
              currency={currency}
            />
          </div>
        )}
      </main>

      {showForm && (
        <TransactionForm initialType={formInitialType} onClose={() => setShowForm(false)} />
      )}
      {editingTransaction && (
        <TransactionForm
          transactionToEdit={editingTransaction}
          onClose={() => setEditingTransaction(null)}
        />
      )}
      {showImport && (
        <ImportTransactions categories={categories} onClose={() => setShowImport(false)} />
      )}
      <UndoToasts />
    </div>
  );
}
