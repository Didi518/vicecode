import { ThemeDialogContent } from '../dialogs';

import type { Command } from './types';

export const COMMANDS: Command[] = [
  {
    name: 'nouveau',
    description: 'Commencer une conversation',
    value: '/nouveau',
    action: (ctx) => {
      ctx.toast.show({ message: 'Commencer une nouvelle conversation...' });
    },
  },
  {
    name: 'agents',
    description: "changer d'agent",
    value: '/agents',
    action: (ctx) => {
      ctx.dialog.open({
        title: 'Sélectionner un agent',
        children: <text>Liste des agents en cours de récupération...</text>,
      });
    },
  },
  {
    name: 'models',
    description: "Choisir le modèle d'IA pour la conversation",
    value: '/models',
    action: (ctx) => {
      ctx.dialog.open({
        title: 'Sélectionner un modèle',
        children: <text>Liste des modèles en cours de récupération...</text>,
      });
    },
  },
  {
    name: 'sessions',
    description: 'Voir les conversations précédentes',
    value: '/sessions',
    action: (ctx) => {
      ctx.toast.show({
        message: 'Chargement des conversations précédentes...',
      });
    },
  },
  {
    name: 'theme',
    description: 'Changer la couleur du thème',
    value: '/theme',
    action: (ctx) => {
      ctx.dialog.open({
        title: 'Sélectionner un thème',
        children: <ThemeDialogContent />,
      })
    },
  },
  {
    name: 'connexion',
    description: "Se connecter à l'interface web",
    value: '/connexion',
    action: (ctx) => {
      ctx.toast.show({ message: 'Ouvrir un navigateur pour se connecter...' });
    },
  },
  {
    name: 'déconnexion',
    description: "Se déconnecter de l'interface web",
    value: '/deconnexion',
    action: (ctx) => {
      ctx.toast.show({ variant: 'success', message: 'Vous êtes déconnecté' });
    },
  },
  {
    name: 'upgrade',
    description: 'Acheter des crédits',
    value: '/upgrade',
    action: (ctx) => {
      ctx.toast.show({ message: 'Ouvrir le portail de mise à niveau...' });
    },
  },
  {
    name: 'usage',
    description: "Voir l'utilisation des crédits",
    value: '/usage',
    action: (ctx) => {
      ctx.toast.show({ message: 'Voir le portail de facturation...' });
    },
  },
  {
    name: 'quitter',
    description: "Quitter l'application",
    value: '/quitter',
    action: (ctx) => {
      ctx.exit();
    },
  },
];
