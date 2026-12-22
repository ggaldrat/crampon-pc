import { useState } from 'react'
import { Cpu, Info } from 'lucide-react'
import { UI_TEXT } from '@crampon/commun'
import {
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { CramponModelDialog } from './ModelDialog'
import { CramponAboutDialog } from './AboutDialog'

/**
 * Bas de la barre latérale, comme le tiroir du téléphone : Model, About.
 * Les réglages sont cachés (décision du 22/12/2026).
 */
export function CramponSidebarLinks() {
  const [open, setOpen] = useState<'model' | 'about' | null>(null)
  const links = [
    { id: 'model' as const, label: UI_TEXT.model, icon: Cpu },
    { id: 'about' as const, label: UI_TEXT.about, icon: Info },
  ]
  return (
    <SidebarFooter className="border-t border-sidebar-border px-1 pt-2">
      <SidebarMenu>
        {links.map(({ id, label, icon: Icon }) => (
          <SidebarMenuItem key={id}>
            <SidebarMenuButton onClick={() => setOpen(id)}>
              <Icon className="size-4 shrink-0 text-foreground/70" />
              <span className="min-w-0 truncate leading-5">{label}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
      <CramponModelDialog
        open={open === 'model'}
        onOpenChange={(o) => setOpen(o ? 'model' : null)}
      />
      <CramponAboutDialog
        open={open === 'about'}
        onOpenChange={(o) => setOpen(o ? 'about' : null)}
      />
    </SidebarFooter>
  )
}
