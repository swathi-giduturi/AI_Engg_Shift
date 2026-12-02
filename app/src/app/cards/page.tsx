import type { Metadata } from 'next'
import { CardsView } from '@/components/Tools'
import { liteCatalogue } from '@/lib/lite'

export const metadata: Metadata = { title: 'Interview cards' }
export default function Page() { return <CardsView modules={liteCatalogue().modules} /> }
