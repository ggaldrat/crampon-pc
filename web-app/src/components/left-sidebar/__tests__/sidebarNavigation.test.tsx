import '@testing-library/jest-dom/vitest'
import type { ComponentProps, ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  useLocation: ({ select }: { select?: (l: { pathname: string }) => unknown } = {}) =>
    select ? select({ pathname: '/' }) : { pathname: '/' },
}))
vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))
vi.mock('@/hooks/useLeftPanel', () => ({ useLeftPanel: () => ({ open: true }) }))
vi.mock('@/stores/titlebar-layout-store', () => ({ useTitlebarLayout: () => 0 }))
vi.mock('@/containers/DownloadManegement', () => ({ DownloadManagement: () => null }))
vi.mock('@/containers/dialogs/SkillsManagerDialog', () => ({
  default: ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) =>
    open ? <div role="dialog"><button onClick={() => onOpenChange(false)}>Close skills</button></div> : null,
}))
vi.mock('@/hooks/useThreadManagement', () => ({ useThreadManagement: () => ({ addFolder: vi.fn() }) }))
vi.mock('@/hooks/useSearchDialog', () => ({ useSearchDialog: () => ({ open: false, setOpen: vi.fn() }) }))
vi.mock('@/hooks/useProjectDialog', () => ({ useProjectDialog: () => ({ open: false, setOpen: vi.fn() }) }))
vi.mock('@/containers/dialogs/AddProjectDialog', () => ({ default: () => null }))
vi.mock('@/containers/dialogs/SearchDialog', () => ({ SearchDialog: () => null }))
vi.mock('../NavHistory', () => ({ NavHistory: () => <div>Chats and tasks</div> }))
vi.mock('../NavProjects', () => ({ NavProjects: () => <div>Projects</div> }))
vi.mock('@/components/ui/sidebar', () => {
  const Box = ({ children }: { children: ReactNode }) => <div>{children}</div>
  return {
    Sidebar: Box,
    SidebarContent: Box,
    SidebarHeader: Box,
    SidebarFooter: Box,
    SidebarMenu: ({ children }: { children: ReactNode }) => <ul>{children}</ul>,
    SidebarMenuItem: ({ children }: { children: ReactNode }) => <li>{children}</li>,
    SidebarMenuButton: (props: ComponentProps<'button'> & { asChild?: boolean; isActive?: boolean }) => {
      const { asChild, isActive, ...buttonProps } = props
      void asChild
      void isActive
      return <button {...buttonProps} />
    },
    SidebarTrigger: () => null,
    SidebarRail: () => null,
    useSidebar: () => ({ isMobile: false, setOpenMobile: vi.fn(), closeMobileForNavigation: vi.fn() }),
  }
})
vi.mock('@/crampon/ModelDialog', () => ({ CramponModelDialog: () => null }))
vi.mock('@/crampon/AboutDialog', () => ({ CramponAboutDialog: () => null }))
vi.mock('@/components/animated-icon/animated-lucide', () => ({
  AnimatedLucideIcon: () => null,
}))

import { LeftSidebar } from '..'

it('renders one sidebar: navigation, projects and a single history, with no tab switcher', () => {
  render(<LeftSidebar />)
  expect(screen.getByText('common:newChat')).toBeInTheDocument()
  expect(screen.getByText('Projects')).toBeInTheDocument()
  expect(screen.getByText('Chats and tasks')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'common:cowork' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'common:home' })).not.toBeInTheDocument()
})

it('suit la maquette v2 : New chat en haut, Model et About en bas, pas de réglages', () => {
  render(<LeftSidebar />)
  expect(screen.getByTestId('new-chat-button')).toHaveTextContent('common:newChat')
  for (const gone of ['common:search', 'common:settings', 'common:hub', 'common:skills']) {
    expect(screen.queryByText(gone)).not.toBeInTheDocument()
  }
  expect(screen.queryByTestId('nav-artifacts')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Model' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'About' })).toBeInTheDocument()
  expect(screen.queryByText('Settings')).not.toBeInTheDocument()
})
