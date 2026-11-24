import React from 'react'
import ReactDOM from 'react-dom/client'
import { AppShellSkeleton, AuthCardSkeleton, SiteSkeleton } from '@/components/data/Skeletons'
import '@/index.css'

// The public clinic website lives at the root; the EMR portal lives under /portal.
// Each is loaded on demand so website visitors never download the portal code.
const path = window.location.pathname
const isPortal = path === '/portal' || path.startsWith('/portal/')
const isAuthPage = /^\/portal\/(login|forgot-password|reset-password)/.test(path)

const root = ReactDOM.createRoot(document.getElementById('root'))

// Show a skeleton of what is coming while the code downloads.
root.render(isPortal ? (isAuthPage ? <AuthCardSkeleton /> : <AppShellSkeleton />) : <SiteSkeleton />)

const load = isPortal ? import('@/App.jsx') : import('@/site/Site.jsx')
load.then(({ default: Root }) => root.render(<Root />))
