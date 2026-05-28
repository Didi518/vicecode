import { SUPPORTED_CHAT_MODELS } from '@nightcode/shared';

import { clearAuth } from '../../lib/auth';
import { performLogin } from '../../lib/oauth';
import { openBillingPortal, openUpgradeCheckout } from '../../lib/upgrade';
import {
  AgentsDialogContent,
  ModelsDialogContent,
  SessionsDialogContent,
  ThemeDialogContent
} from '../dialogs';

import type { Command } from './types';

export const COMMANDS: Command[] = [
  {
    name: 'nouveau',
    description: 'Commencer une conversation',
    value: '/nouveau',
    action: (ctx) => {
      ctx.navigate('/');
    }
  },
  {
    name: 'agents',
    description: "changer d'agent",
    value: '/agents',
    action: (ctx) => {
      ctx.dialog.open({
        title: 'Sélectionner un agent',
        children: <AgentsDialogContent currentMode={ctx.mode} onSelectMode={ctx.setMode} />
      });
    }
  },
  {
    name: 'models',
    description: "Choisir le modèle d'IA pour la conversation",
    value: '/models',
    action: (ctx) => {
      ctx.dialog.open({
        title: 'Sélectionner un modèle',
        children: (
          <ModelsDialogContent
            models={SUPPORTED_CHAT_MODELS.map((model) => model.id)}
            onSelectModel={ctx.setModel}
          />
        )
      });
    }
  },
  {
    name: 'sessions',
    description: 'Voir les conversations précédentes',
    value: '/sessions',
    action: (ctx) => {
      ctx.dialog.open({
        title: 'Sessions',
        children: <SessionsDialogContent />
      });
    }
  },
  {
    name: 'theme',
    description: 'Changer la couleur du thème',
    value: '/theme',
    action: (ctx) => {
      ctx.dialog.open({
        title: 'Sélectionner un thème',
        children: <ThemeDialogContent />
      });
    }
  },
  {
    name: 'connexion',
    description: "Se connecter à l'interface web",
    value: '/connexion',
    action: async (ctx) => {
      ctx.toast.show({ message: 'Ouvrir un navigateur pour se connecter...' });

      try {
        await performLogin();
        ctx.toast.show({ variant: 'success', message: 'Connexion réussie !' });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Une erreur est survenue lors de la connexion';

        ctx.toast.show({ variant: 'error', message });
      }
    }
  },
  {
    name: 'déconnexion',
    description: "Se déconnecter de l'interface web",
    value: '/deconnexion',
    action: (ctx) => {
      clearAuth();
      ctx.toast.show({ variant: 'success', message: 'Vous êtes déconnecté' });
    }
  },
  {
    name: 'upgrade',
    description: 'Acheter des crédits',
    value: '/upgrade',
    action: async (ctx) => {
      ctx.toast.show({ message: 'Ouvrir le portail de mise à niveau...' });

      try {
        await openUpgradeCheckout();
        ctx.toast.show({ variant: 'success', message: 'Checkout ouvert sur le navigateur !' });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Une erreur est survenue lors de l'ouverture du checkout";
        ctx.toast.show({ variant: 'error', message });
      }
    }
  },
  {
    name: 'usage',
    description: "Voir l'utilisation des crédits",
    value: '/usage',
    action: async (ctx) => {
      try {
        await openBillingPortal();
        ctx.toast.show({ variant: 'success', message: 'Portail de facturation ouvert !' });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Une erreur est survenue lors de l'ouverture du portail de facturation";
        ctx.toast.show({ variant: 'error', message });
      }
    }
  },
  {
    name: 'quitter',
    description: "Quitter l'application",
    value: '/quitter',
    action: (ctx) => {
      ctx.exit();
    }
  }
];
