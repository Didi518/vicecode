import type { Command } from './types';

export const COMMANDS: Command[] = [
  {
    name: 'nouveau',
    description: 'Commencer une conversation',
    value: '/nouveau',
  },
  {
    name: 'agents',
    description: "changer d'agent",
    value: '/agents',
  },
  {
    name: 'models',
    description: "Choisir le modèle d'IA pour la conversation",
    value: '/models',
  },
  {
    name: 'sessions',
    description: 'Voir les conversations précédentes',
    value: '/sessions',
  },
  {
    name: 'theme',
    description: 'Changer la couleur du thème',
    value: '/theme',
  },
  {
    name: 'connexion',
    description: "Se connecter à l'interface web",
    value: '/connexion',
  },
  {
    name: 'déconnexion',
    description: "Se déconnecter de l'interface web",
    value: '/deconnexion',
  },
  {
    name: 'upgrade',
    description: 'Acheter des crédits',
    value: '/upgrade',
  },
  {
    name: 'usage',
    description: "Voir l'utilisation des crédits",
    value: '/usage',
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
