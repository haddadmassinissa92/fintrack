import type { Metadata } from "next";
import Link from "next/link";
import { Wallet, ShieldCheck, Lock, Trash2, Mail, ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Politique de confidentialité de FinTrack — gestion des données personnelles, sécurité et suppression de compte.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 px-4 py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-accent-600 transition"
          >
            <ArrowLeft size={15} />
            Retour à FinTrack
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-accent-600 flex items-center justify-center">
              <Wallet size={16} className="text-white" />
            </div>
            <span className="font-bold text-base">FinTrack</span>
          </div>
        </div>

        <header className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-600 bg-accent-50 dark:bg-accent-950/50 px-2.5 py-1 rounded-full">
            <ShieldCheck size={14} />
            Confidentialité & Protection des données
          </div>
          <h1 className="text-2xl font-bold">Politique de confidentialité</h1>
          <p className="text-sm text-zinc-500">
            Dernière mise à jour : 1er décembre 2026 — Applicable à l&apos;application web FinTrack et à l&apos;application mobile Android FinTrack.
          </p>
        </header>

        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            1. Données collectées
          </h2>
          <p>
            FinTrack collecte uniquement les données strictement nécessaires au fonctionnement de votre suivi financier personnel :
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Informations de compte :</strong> nom d&apos;utilisateur, adresse e-mail et mot de passe chiffré (hachage irréversible via bcrypt).
            </li>
            <li>
              <strong>Données financières saisies par vos soins :</strong> portefeuilles, transactions (revenus, dépenses, virements), catégories, budgets, objectifs d&apos;épargne, dettes, transactions récurrentes et justificatifs photo que vous choisissez d&apos;ajouter.
            </li>
            <li>
              <strong>Données de sécurité :</strong> jeton de session (cookie httpOnly sur le web, coffre sécurisé chiffré sur mobile) et paramètres optionnels de double authentification (2FA) ou code PIN.
            </li>
          </ul>
        </section>

        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            2. Utilisation et partage des données
          </h2>
          <p>
            Vos données financières sont utilisées exclusivement pour afficher vos tableaux de bord, calculs de budget et rapports dans votre espace personnel (ou avec les personnes avec lesquelles vous décidez explicitement de partager un compte).
          </p>
          <p>
            <strong>FinTrack ne vend, ne loue et ne cède jamais vos données personnelles ou financières à des tiers.</strong>
          </p>
          <p>
            Si des bannières ou annonces publicitaires sont affichées dans une future version de l&apos;application mobile (par exemple via Google AdMob), le prestataire publicitaire peut utiliser l&apos;identifiant publicitaire de l&apos;appareil selon votre consentement, sans jamais avoir accès à vos transactions ni à vos soldes.
          </p>
        </section>

        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <Lock size={16} className="text-accent-600" />
            3. Sécurité et conservation
          </h2>
          <p>
            Toutes les communications entre l&apos;application mobile, le site web et le serveur sont chiffrées en transit via HTTPS/TLS. Vos données sont conservées tant que votre compte reste actif. Vous pouvez à tout moment exporter l&apos;intégralité de vos données au format JSON depuis les paramètres de l&apos;application.
          </p>
        </section>

        <section
          id="delete-account"
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300"
        >
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <Trash2 size={16} className="text-red-500" />
            4. Suppression de votre compte et de vos données
          </h2>
          <p>
            Vous pouvez supprimer définitivement votre compte et l&apos;ensemble de vos données à tout moment en autonomie :
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Dans l&apos;application Android :</strong> ouvrez <em>Profil &amp; paramètres → Supprimer mon compte</em>.
            </li>
            <li>
              <strong>Sur le site web :</strong> ouvrez{" "}
              <Link href="/settings" className="text-accent-600 hover:underline">
                Paramètres
              </Link>{" "}
              → <em>Zone de danger → Supprimer définitivement mon compte</em>.
            </li>
          </ul>
          <p>
            La suppression efface immédiatement et définitivement votre profil utilisateur, vos portefeuilles, transactions, budgets, objectifs d&apos;épargne, dettes, transactions récurrentes, catégories, partages et abonnements push, sans aucune conservation ultérieure.
          </p>
        </section>

        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <Mail size={16} className="text-accent-600" />
            5. Contact
          </h2>
          <p>
            Pour toute question relative à vos données personnelles ou pour demander une suppression manuelle de compte, contactez le développeur à l&apos;adresse :{" "}
            <a
              href="mailto:hmassinissa39@gmail.com"
              className="text-accent-600 font-medium hover:underline"
            >
              hmassinissa39@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
