import { Link } from '@tanstack/react-router'
import { Cpu, Info, Settings } from 'lucide-react'
import { UI_TEXT } from '@crampon/commun'
import { route } from '@/constants/routes'
import {
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

/**
 * Bas de la barre latérale, comme le tiroir du téléphone (maquette v2) :
 * Model, Settings, About.
 */
const LINKS = [
  {
    label: UI_TEXT.model,
    icon: Cpu,
    to: route.settings.providers,
    params: { providerName: 'llamacpp' },
  },
  { label: UI_TEXT.settings, icon: Settings, to: route.settings.general },
  { label: UI_TEXT.about, icon: Info, to: route.settings.general, hash: 'about' },
] as const

export function CramponSidebarLinks() {
  return (
    <SidebarFooter className="border-t border-sidebar-border px-1 pt-2">
      <SidebarMenu>
        {LINKS.map(({ label, icon: Icon, ...link }) => (
          <SidebarMenuItem key={label}>
            <SidebarMenuButton asChild>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              <Link {...(link as any)}>
                <Icon className="size-4 shrink-0 text-foreground/70" />
                <span className="min-w-0 truncate leading-5">{label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarFooter>
  )
}
