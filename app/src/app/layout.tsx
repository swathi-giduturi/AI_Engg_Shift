import type { Metadata } from 'next'
import './globals.css'
import { ProgressProvider } from '@/components/ProgressProvider'
import { Shell } from '@/components/Shell'

export const metadata: Metadata = {
  title: { default: 'Agent Engineer Course', template: '%s · Agent Engineer Course' },
  description: 'Study app for the Agent Engineer self-study course.',
}

// Sets the saved theme before first paint so the page does not flash.
const themeScript = `try{var t=localStorage.getItem('course-app:theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <ProgressProvider>
          <Shell>{children}</Shell>
        </ProgressProvider>
      </body>
    </html>
  )
}
