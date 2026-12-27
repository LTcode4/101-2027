import { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/:lang(en)?',
    component: () => import('layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        name: 'GamePage',
        component: () => import('pages/GamePage.vue'),
        children: [
          { path: 'birth', name: 'birth', component: () => import('pages/BirthPage.vue') },
          { path: 'palace', name: 'palace', component: () => import('pages/PalacePage.vue') },
        ],
      },
    ],
  },
  {
    path: '/:catchAll(.*)*',
    redirect: '/',
  },
];

export default routes;
