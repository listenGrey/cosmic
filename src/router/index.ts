// src/router/index.ts （新建文件）
import { createRouter, createWebHistory } from 'vue-router'
import Home from '../views/Home.vue'
import Creation from '../views/Creation.vue'

const routes = [
    {
        path: '/',
        name: 'home',
        component: Home
    },
    {
        path: '/creation',
        name: 'creation',
        component: Creation
    },
    // 后续可加其他页面
    // {
    //   path: '/about',
    //   name: 'about',
    //   component: () => import('../views/AboutView.vue')
    // }
]

const router = createRouter({
    history: createWebHistory(),
    routes
})

export default router
