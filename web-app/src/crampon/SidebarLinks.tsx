import { useState } from 'react'
import { Info } from 'lucide-react'
import { UI_TEXT } from '@crampon/commun'
import {
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { CramponAboutDialog } from './AboutDialog'

/**
 * Bas de la barre latérale, comme le tiroir du téléphone : About seulement.
 * Ni réglages ni choix de modèle (décisions du 22/12/2026) : About dit
 * quel modèle Crampon a choisi.
 */
export function CramponSidebarLinks() {
  const [open, setOpen] = useState<'about' | null>(null)
  const links = [{ id: 'about' as const, label: UI_TEXT.about, icon: Info }]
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
      <CramponAboutDialog
        open={open === 'about'}
        onOpenChange={(o) => setOpen(o ? 'about' : null)}
      />
    </SidebarFooter>
  )
}
