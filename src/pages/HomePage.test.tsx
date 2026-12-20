import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocaleProvider } from '../context/LocaleContext'
import { HomePage } from './HomePage'
import { TestVisibilityProvider } from '../test/visibility'

vi.mock('../components/gallery/GalleryGrid', () => ({
  GalleryGrid: () => {
    const location = useLocation()
    return <div data-testid="gallery-grid" data-pathname={location.pathname} data-search={location.search}>Approved photo collection</div>
  },
}))
const originalScrollIntoView = Element.prototype.scrollIntoView
function homePage(path: string) {
  const user = userEvent.setup()
  render(<LocaleProvider><TestVisibilityProvider><MemoryRouter initialEntries={[path]}><HomePage /></MemoryRouter></TestVisibilityProvider></LocaleProvider>)
  return user
}
beforeEach(() => { Element.prototype.scrollIntoView = vi.fn() })
afterEach(() => { Element.prototype.scrollIntoView = originalScrollIntoView })

describe('gallery journal navigation', () => {
  it('sends every way in to the photo booth, from the header, hero and closing note', () => {
    homePage('/')
    const header = screen.getByRole('navigation', { name: 'Primary navigation' })
    expect(within(header).getByRole('link', { name: 'Make your Polaroid' })).toHaveAttribute('href', '/photobooth')
    const hero = screen.getByRole('region', { name: /Our journey,\s*through your eyes\./ })
    expect(within(hero).getByRole('link', { name: 'Make your Polaroid' })).toHaveAttribute('href', '/photobooth')
    expect(within(hero).getByRole('button', { name: 'View the gallery' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /Every perspective/ })).getByRole('link', { name: 'Make your Polaroid' })).toHaveAttribute('href', '/photobooth')
    expect(screen.queryByRole('button', { name: /Share (your )?photos|Take a photo/ })).not.toBeInTheDocument()
    expect(document.querySelector('input[type=file]')).toBeNull()
  })

  it('scrolls to the gallery from the hero', async () => {
    const user = homePage('/')
    await user.click(screen.getByRole('button', { name: 'View the gallery' }))
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
  })

  it('preserves the gallery and selected memory while translating the front page', async () => {
    const memoryId = '52d0b802-1bee-48be-bb11-d8a2331f9e09'
    const user = homePage(`/gallery?memory=${memoryId}`)
    await user.click(screen.getByRole('button', { name: 'Tukar ke Bahasa Melayu' }))
    const hero = screen.getByRole('region', { name: /Perjalanan kami,\s*melalui mata anda\./ })
    expect(within(hero).getByRole('link', { name: 'Buat Polaroid anda' })).toHaveAttribute('href', '/photobooth')
    expect(screen.getByTestId('gallery-grid')).toHaveAttribute('data-search', `?memory=${memoryId}`)
    expect(screen.getByRole('heading', { name: 'Detik yang kita kenang.' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Switch to English' }))
    expect(screen.getByRole('heading', { name: 'The moments in between.' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
  })

  it('shows the guest their own sent prints above the gallery', () => {
    window.localStorage.setItem('an-my-prints', JSON.stringify([{ mediaId: 'media-1', sentAt: 1, layout: 'single', status: 'approved' }, { mediaId: 'media-2', sentAt: 2, layout: 'strip', status: 'pending' }]))
    homePage('/')
    const prints = screen.getByRole('complementary', { name: 'Your prints' })
    expect(within(prints).getByText('On the wall')).toBeInTheDocument()
    expect(within(prints).getByText(/Developing/)).toBeInTheDocument()
    window.localStorage.removeItem('an-my-prints')
  })
})
