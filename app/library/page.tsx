'use client'
import { FormEvent, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'

type Book = {
  id: string
  title: string
  author: string | null
  genre: string | null
  description?: string | null
  image_url: string | null
  pdf_url: string | null
  created_at?: string
}

type NewBookForm = {
  title: string
  author: string
  genre: string
  description: string
  image_url: string
  pdf_url: string
}

type FavoriteAuthor = {
  id: string
  name: string
  tag: string | null
}

type NewAuthorForm = {
  name: string
  tag: string
}

export default function Library() {
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedAuthor, setSelectedAuthor] = useState<string>('All')
  const [failedAuthorImages, setFailedAuthorImages] = useState<Record<string, boolean>>({})
  const [failedBookImages, setFailedBookImages] = useState<Record<string, boolean>>({})
  const [activePdfUrl, setActivePdfUrl] = useState<string | null>(null)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [editingBookId, setEditingBookId] = useState<string | null>(null)
  const [savingBook, setSavingBook] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [coverUploadError, setCoverUploadError] = useState<string | null>(null)
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null)
  const [bookActionMessage, setBookActionMessage] = useState<string | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [favoriteAuthors, setFavoriteAuthors] = useState<FavoriteAuthor[]>([])
  const [authorsLoading, setAuthorsLoading] = useState(true)
  const [authorsError, setAuthorsError] = useState<string | null>(null)
  const [isAddAuthorOpen, setIsAddAuthorOpen] = useState(false)
  const [savingAuthor, setSavingAuthor] = useState(false)
  const [authorSubmitError, setAuthorSubmitError] = useState<string | null>(null)
  const [newAuthorForm, setNewAuthorForm] = useState<NewAuthorForm>({ name: '', tag: '' })
  const [newBookForm, setNewBookForm] = useState<NewBookForm>({
    title: '',
    author: '',
    genre: '',
    description: '',
    image_url: '',
    pdf_url: '',
  })
  const sidebarAuthors = [
    {
      name: 'Fyodor Dostoevsky',
      image: 'https://upload.wikimedia.org/wikipedia/commons/7/78/Dostoevsky_1872.jpg',
      fallback: 'https://upload.wikimedia.org/wikipedia/commons/7/78/Dostoevsky_1872.jpg',
    },
    {
      name: 'Hermann Hesse',
      image: 'https://upload.wikimedia.org/wikipedia/commons/d/da/Hermann_Hesse_1927.jpg',
      fallback: 'https://upload.wikimedia.org/wikipedia/commons/d/da/Hermann_Hesse_1927.jpg',
    },
    {
      name: 'Albert Camus',
      image: 'https://upload.wikimedia.org/wikipedia/commons/0/08/Albert_Camus%2C_Nobel_prize_photo.jpg',
      fallback: 'https://upload.wikimedia.org/wikipedia/commons/0/08/Albert_Camus%2C_Nobel_prize_photo.jpg',
    },
    {
      name: 'Oscar Wilde',
      image: 'https://upload.wikimedia.org/wikipedia/commons/9/92/Oscar_Wilde_3.jpg',
      fallback: 'https://upload.wikimedia.org/wikipedia/commons/9/92/Oscar_Wilde_3.jpg',
    },
  ]

  useEffect(() => {
    fetchBooks()
    fetchFavoriteAuthors()
  }, [])

  useEffect(() => {
    if (!bookActionMessage) return
    const timer = window.setTimeout(() => setBookActionMessage(null), 1800)
    return () => window.clearTimeout(timer)
  }, [bookActionMessage])

  async function fetchBooks() {
    setFetchError(null)
    const { data, error } = await supabase.from('books').select('*').order('created_at', { ascending: false })
    if (error) {
      setFetchError(error.message)
      setLoading(false)
      return
    }
    if (data) setBooks(data as Book[])
    setLoading(false)
  }

  async function fetchFavoriteAuthors() {
    setAuthorsError(null)
    setAuthorsLoading(true)
    const { data, error } = await supabase.from('favorite_authors').select('*').order('name', { ascending: true })
    if (error) {
      setAuthorsError(error.message)
      setAuthorsLoading(false)
      return
    }
    if (data) setFavoriteAuthors(data as FavoriteAuthor[])
    setAuthorsLoading(false)
  }

  async function deleteBook(bookToDelete: Book) {
    const confirmed = window.confirm('Are you sure you want to delete this book?')
    if (!confirmed) return

    const previousBooks = books
    setBooks((prev) => prev.filter((book) => book.id !== bookToDelete.id))

    const { error } = await supabase.from('books').delete().eq('id', bookToDelete.id)
    if (error) {
      setBooks(previousBooks)
      window.alert(`Failed to delete book: ${error.message}`)
      return
    }

    // Optional cleanup: remove uploaded cover from storage bucket when applicable.
    const publicPrefix = '/storage/v1/object/public/book-covers/'
    if (bookToDelete.image_url && bookToDelete.image_url.includes(publicPrefix)) {
      const encodedPath = bookToDelete.image_url.split(publicPrefix)[1]
      const objectPath = encodedPath ? decodeURIComponent(encodedPath.split('?')[0]) : ''
      if (objectPath) {
        await supabase.storage.from('book-covers').remove([objectPath])
      }
    }
  }

  const normalizedSearch = searchTerm.toLowerCase().trim()
  const filteredBooks = books.filter((book) => {
    const matchesSearch =
      (book.title || '').toLowerCase().includes(normalizedSearch) ||
      (book.author || '').toLowerCase().includes(normalizedSearch)

    const matchesAuthor =
      selectedAuthor === 'All' ? true : (book.author || '') === selectedAuthor

    return matchesSearch && matchesAuthor
  })

  const libraryInsights = useMemo(() => {
    const totalBooks = books.length

    const tagCounts = new Map<string, number>()
    books.forEach((book) => {
      const rawTag = ((book as Book & { category?: string | null; tag?: string | null }).category
        || (book as Book & { category?: string | null; tag?: string | null }).tag
        || book.genre
        || 'Uncategorized')
      const normalizedTag = rawTag.trim() || 'Uncategorized'
      tagCounts.set(normalizedTag, (tagCounts.get(normalizedTag) || 0) + 1)
    })

    let topTag = '—'
    let topTagCount = 0
    tagCounts.forEach((count, tag) => {
      if (count > topTagCount) {
        topTag = tag
        topTagCount = count
      }
    })

    const progressValues = books
      .map((book) => (book as Book & { progress_percent?: number | null }).progress_percent)
      .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
    const avgProgress = progressValues.length > 0
      ? progressValues.reduce((sum, value) => sum + value, 0) / progressValues.length
      : null

    return {
      totalBooks,
      topTag,
      avgProgress,
    }
  }, [books])

  function openPdfReader(url: string | null) {
    if (!url) return
    setPdfLoading(true)
    setActivePdfUrl(url)
  }

  function closePdfReader() {
    setActivePdfUrl(null)
    setPdfLoading(false)
  }

  function goHome() {
    setSelectedAuthor('All')
    setSearchTerm('')
    closePdfReader()
  }

  function openAddModal() {
    setSubmitError(null)
    setEditingBookId(null)
    setBookActionMessage(null)
    setNewBookForm({
      title: '',
      author: '',
      genre: '',
      description: '',
      image_url: '',
      pdf_url: '',
    })
    setCoverPreviewUrl(null)
    setCoverUploadError(null)
    setIsAddModalOpen(true)
  }

  function openEditModal(book: Book) {
    setSubmitError(null)
    setBookActionMessage(null)
    setEditingBookId(book.id)
    setNewBookForm({
      title: book.title || '',
      author: book.author || '',
      genre: book.genre || '',
      description: book.description || '',
      image_url: book.image_url || '',
      pdf_url: book.pdf_url || '',
    })
    setCoverPreviewUrl(book.image_url || null)
    setCoverUploadError(null)
    setIsAddModalOpen(true)
  }

  function closeAddModal() {
    if (savingBook) return
    setIsAddModalOpen(false)
    setEditingBookId(null)
    setSubmitError(null)
    setCoverUploadError(null)
    setUploadingCover(false)
    setCoverPreviewUrl(null)
  }

  function openAddAuthorModal() {
    setAuthorSubmitError(null)
    setIsAddAuthorOpen(true)
  }

  function closeAddAuthorModal() {
    if (savingAuthor) return
    setIsAddAuthorOpen(false)
    setAuthorSubmitError(null)
  }

  function onFormChange(field: keyof NewBookForm, value: string) {
    setNewBookForm((prev) => ({ ...prev, [field]: value }))
  }

  async function onCoverFileSelected(file: File | null) {
    if (!file) return

    setCoverUploadError(null)
    setUploadingCover(true)

    const fileExt = file.name.includes('.') ? file.name.split('.').pop() : 'jpg'
    const safeExt = (fileExt || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
    const uniqueFileName = `cover-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt || 'jpg'}`

    const { error: uploadError } = await supabase.storage
      .from('book-covers')
      .upload(uniqueFileName, file, { upsert: false })

    if (uploadError) {
      setCoverUploadError(uploadError.message)
      setUploadingCover(false)
      return
    }

    const { data } = supabase.storage.from('book-covers').getPublicUrl(uniqueFileName)
    const publicUrl = data.publicUrl

    setNewBookForm((prev) => ({ ...prev, image_url: publicUrl }))
    setCoverPreviewUrl(publicUrl)
    setUploadingCover(false)
  }

  function onAuthorFormChange(field: keyof NewAuthorForm, value: string) {
    setNewAuthorForm((prev) => ({ ...prev, [field]: value }))
  }

  async function saveBook(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!newBookForm.title.trim() || !newBookForm.author.trim() || !newBookForm.genre.trim()) {
      setSubmitError('Title, author, and genre are required.')
      return
    }

    setSavingBook(true)
    setSubmitError(null)

    const payload = {
      title: newBookForm.title.trim(),
      author: newBookForm.author.trim(),
      genre: newBookForm.genre.trim(),
      description: newBookForm.description.trim() || '',
      image_url: newBookForm.image_url.trim() || null,
      pdf_url: newBookForm.pdf_url.trim() || null,
    }

    const saveQuery = editingBookId
      ? supabase.from('books').update(payload).eq('id', editingBookId).select('*').single()
      : supabase.from('books').insert(payload).select('*').single()

    const { data, error } = await saveQuery

    if (error) {
      setSubmitError(editingBookId ? `Could not update book: ${error.message}` : error.message)
      setSavingBook(false)
      return
    }

    if (data) {
      const savedBook = data as Book
      if (editingBookId) {
        setBooks((prev) => prev.map((book) => (book.id === savedBook.id ? savedBook : book)))
        setBookActionMessage('Updated successfully!')
      } else {
        setBooks((prev) => [savedBook, ...prev])
      }
      setFailedBookImages((prev) => {
        const next = { ...prev }
        delete next[savedBook.id]
        return next
      })
    }

    setNewBookForm({
      title: '',
      author: '',
      genre: '',
      description: '',
      image_url: '',
      pdf_url: '',
    })
    setCoverUploadError(null)
    setCoverPreviewUrl(null)
    setSavingBook(false)
    setEditingBookId(null)
    setIsAddModalOpen(false)
  }

  async function addAuthor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!newAuthorForm.name.trim()) {
      setAuthorSubmitError('Author name is required.')
      return
    }

    setSavingAuthor(true)
    setAuthorSubmitError(null)

    const payload = {
      name: newAuthorForm.name.trim(),
      tag: newAuthorForm.tag.trim() || null,
    }

    const { data, error } = await supabase.from('favorite_authors').insert(payload).select('*').single()
    if (error) {
      setAuthorSubmitError(error.message)
      setSavingAuthor(false)
      return
    }

    if (data) {
      const createdAuthor = data as FavoriteAuthor
      setFavoriteAuthors((prev) => {
        const next = [createdAuthor, ...prev]
        next.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
        return next
      })
    }

    setNewAuthorForm({ name: '', tag: '' })
    setSavingAuthor(false)
    setIsAddAuthorOpen(false)
  }

  const isHomeActive = selectedAuthor === 'All' && normalizedSearch.length === 0

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', backgroundColor: '#0b0f1a', color: 'white', fontFamily: 'sans-serif' }}>
      
      {/* LEFT SIDE: Favorite Authors Sidebar */}
      <div style={{ width: '280px', flexShrink: 0, overflowY: 'auto', borderRight: '1px solid #1e293b', padding: '32px 20px', backgroundColor: '#0f172a' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '28px' }}>
          <span style={{ width: '10px', height: '10px', borderRadius: '9999px', backgroundColor: '#10b981', boxShadow: '0 0 16px rgba(16, 185, 129, 0.6)' }} />
          <button
            type="button"
            onClick={goHome}
            style={{ margin: 0, fontSize: '1.05rem', letterSpacing: '0.16em', color: '#ffffff', fontWeight: 800, background: 'transparent', border: 'none', padding: 0, cursor: 'pointer' }}
            aria-label="Go to library home"
            title="Go to library home"
          >
            VINTAGE READS
          </button>
        </div>
        <h2 style={{ fontSize: '1.2rem', marginBottom: '20px', color: '#94a3b8' }}>Favorite Authors</h2>

        <button
          type="button"
          onClick={goHome}
          style={{
            width: '100%',
            minHeight: '46px',
            textAlign: 'left',
            marginBottom: '10px',
            padding: '12px 12px',
            borderRadius: '12px',
            border: isHomeActive ? '1px solid rgba(212, 175, 55, 0.55)' : '1px solid #334155',
            backgroundColor: isHomeActive ? 'rgba(212, 175, 55, 0.08)' : '#0b1222',
            color: isHomeActive ? '#f8fafc' : '#cbd5e1',
            cursor: 'pointer',
            fontWeight: 800,
            letterSpacing: '0.05em',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
          aria-label="Home"
        >
          <span style={{ color: '#d4af37' }}>⌂</span>
          Home
        </button>

        <button
          type="button"
          onClick={() => setSelectedAuthor('All')}
          style={{
            width: '100%',
            textAlign: 'left',
            marginBottom: '14px',
            padding: '10px 12px',
            borderRadius: '12px',
            border: selectedAuthor === 'All' ? '1px solid rgba(212, 175, 55, 0.55)' : '1px solid #334155',
            backgroundColor: selectedAuthor === 'All' ? 'rgba(212, 175, 55, 0.08)' : '#0b1222',
            color: selectedAuthor === 'All' ? '#f8fafc' : '#cbd5e1',
            cursor: 'pointer',
            fontWeight: 800,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            fontSize: '11px',
          }}
        >
          All Authors
        </button>
  
  
  {/* VINTAGE AUTHOR SIDEBAR */}

{/* SIDEBAR: VINTAGE AUTHOR PORTRAITS */}
{sidebarAuthors.map((author) => {
  const isActive = selectedAuthor === author.name

  return (
    <div
      className="author-card"
      key={author.name}
      onClick={() => setSelectedAuthor(author.name)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') setSelectedAuthor(author.name)
      }}
      style={{
        backgroundColor: isActive ? 'rgba(212, 175, 55, 0.10)' : '#1e293b',
        padding: '12px',
        borderRadius: '12px',
        marginBottom: '12px',
        border: isActive ? '1px solid rgba(212, 175, 55, 0.55)' : '1px solid #334155',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        cursor: 'pointer',
        outline: 'none',
      }}
    >
      <div style={{ width: '48px', height: '48px', borderRadius: '8px', overflow: 'hidden', border: '1px solid #334155', backgroundColor: '#020617', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {!failedAuthorImages[author.name] && (
          <img
            src={author.image}
            alt={author.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(1) contrast(1.2)' }}
            onError={(e) => {
              e.currentTarget.style.display = 'none'
              setFailedAuthorImages((prev) => ({ ...prev, [author.name]: true }))
            }}
          />
        )}
        {failedAuthorImages[author.name] && (
          <span style={{ color: '#94a3b8', fontWeight: 700, fontSize: '18px', textTransform: 'uppercase' }}>
            {author.name.charAt(0)}
          </span>
        )}
      </div>
      <div>
        <p style={{ margin: 0, fontWeight: 'bold', color: isActive ? '#f8fafc' : '#f1f5f9', fontSize: '14px' }}>{author.name}</p>
        <span style={{ fontSize: '11px', color: isActive ? '#d4af37' : '#10b981', fontWeight: 'bold' }}>
          {isActive ? 'FILTER ACTIVE' : 'CLASSIC AUTHOR'}
        </span>
      </div>
    </div>
  );
})}

        {authorsError && (
          <div style={{ color: '#fca5a5', fontSize: '12px', marginTop: '10px' }}>
            Could not load saved authors: {authorsError}
          </div>
        )}

        {!authorsError && authorsLoading && (
          <div style={{ color: '#64748b', fontSize: '12px', marginTop: '10px' }}>
            Loading your authors...
          </div>
        )}

        {!authorsError && !authorsLoading && favoriteAuthors.length > 0 && (
          <div style={{ marginTop: '14px' }}>
            {favoriteAuthors.map((author) => {
              const isActive = selectedAuthor === author.name
              return (
                <div
                  className="author-card"
                  key={author.id}
                  onClick={() => setSelectedAuthor(author.name)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedAuthor(author.name)
                  }}
                  style={{
                    backgroundColor: isActive ? 'rgba(212, 175, 55, 0.10)' : '#0b1222',
                    padding: '12px',
                    borderRadius: '12px',
                    marginBottom: '12px',
                    border: isActive ? '1px solid rgba(212, 175, 55, 0.55)' : '1px dashed #334155',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    cursor: 'pointer',
                    outline: 'none',
                  }}
                >
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      border: isActive ? '1px solid rgba(212, 175, 55, 0.35)' : '1px solid #334155',
                      backgroundColor: '#020617',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ color: '#94a3b8', fontWeight: 800, fontSize: '18px', textTransform: 'uppercase' }}>
                      {author.name?.charAt(0) || '?'}
                    </span>
                  </div>
                  <div>
                    <p style={{ margin: 0, fontWeight: 'bold', color: isActive ? '#f8fafc' : '#f1f5f9', fontSize: '14px' }}>{author.name}</p>
                    <span style={{ fontSize: '11px', color: isActive ? '#d4af37' : '#94a3b8', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                      {author.tag || (isActive ? 'FILTER ACTIVE' : 'FAVORITE')}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <button
          type="button"
          onClick={openAddAuthorModal}
          style={{
            width: '100%',
            marginTop: '10px',
            padding: '12px',
            borderRadius: '12px',
            border: '1px dashed rgba(212, 175, 55, 0.45)',
            backgroundColor: 'rgba(212, 175, 55, 0.04)',
            color: '#d4af37',
            cursor: 'pointer',
            fontWeight: 800,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            fontSize: '11px',
            transition: 'transform 0.12s ease-in-out, background-color 0.2s ease',
          }}
          onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.99)'}
          onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
        >
          + Add Author
        </button>

        <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid #334155' }}>
          <h3 style={{ margin: '0 0 12px 0', fontSize: '11px', letterSpacing: '0.11em', textTransform: 'uppercase', color: '#d4af37', fontWeight: 800 }}>
            Library Insights
          </h3>
          <div style={{ display: 'grid', gap: '8px' }}>
            <div style={{ backgroundColor: '#0b1222', border: '1px solid #273244', borderRadius: '10px', padding: '10px 11px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ color: '#d4af37', fontSize: '13px' }}>✦ Total Books</span>
                <strong style={{ color: '#f8fafc', fontSize: '14px' }}>{libraryInsights.totalBooks}</strong>
              </div>
            </div>
            <div style={{ backgroundColor: '#0b1222', border: '1px solid #273244', borderRadius: '10px', padding: '10px 11px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ color: '#d4af37', fontSize: '13px' }}>◆ Top Tag</span>
                <strong style={{ color: '#f8fafc', fontSize: '13px', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {libraryInsights.topTag}
                </strong>
              </div>
            </div>
            <div style={{ backgroundColor: '#0b1222', border: '1px solid #273244', borderRadius: '10px', padding: '10px 11px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ color: '#d4af37', fontSize: '13px' }}>◈ Avg Progress</span>
                <strong style={{ color: '#f8fafc', fontSize: '14px' }}>
                  {libraryInsights.avgProgress === null ? '—' : `${Math.round(libraryInsights.avgProgress)}%`}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>
  
      {/* RIGHT SIDE: Main Library Content */}
      <div style={{ flex: 1, minWidth: 0, padding: '40px', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 'bold' }}>My Library</h1>
          <button
            onClick={openAddModal}
            style={{ backgroundColor: '#10b981', color: 'white', padding: '10px 20px', borderRadius: '8px', textDecoration: 'none', fontWeight: 'bold', border: 'none', cursor: 'pointer' }}
          >
            + Add Book
          </button>
        </div>
        {fetchError && (
          <div style={{ marginBottom: '18px', color: '#fca5a5', fontSize: '14px' }}>
            Failed to load books: {fetchError}
          </div>
        )}
        {bookActionMessage && (
          <div style={{ marginBottom: '18px', color: '#86efac', fontSize: '14px', fontWeight: 700 }}>
            {bookActionMessage}
          </div>
        )}
  
        <div style={{ position: 'relative', width: '100%', maxWidth: '600px', marginBottom: '30px' }}>
          <span style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', pointerEvents: 'none', lineHeight: 1 }}>
            🔍
          </span>
          <input
            type="text"
            placeholder="Search title..."
            value={searchTerm}
            style={{ width: '100%', padding: '15px 15px 15px 45px', borderRadius: '12px', backgroundColor: '#1e293b', border: '1px solid #334155', color: 'white' }}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
  
        <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
          {loading && (
            <div style={{ gridColumn: '1 / -1', color: '#94a3b8', fontSize: '15px', padding: '10px 2px' }}>
              Loading books...
            </div>
          )}
          {!loading && filteredBooks.length === 0 && (
            <div style={{ gridColumn: '1 / -1', color: '#64748b', fontSize: '15px', padding: '10px 2px' }}>
              No books found for this search.
            </div>
          )}
          {filteredBooks.map((book) => (
            <div className="book-card" key={book.id} style={{ backgroundColor: '#161e2e', borderRadius: '16px', border: '1px solid #2d3748', overflow: 'hidden', height: '500px', width: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative' }}>
              <button
                type="button"
                aria-label={`Edit ${book.title}`}
                onClick={() => openEditModal(book)}
                style={{
                  position: 'absolute',
                  top: '10px',
                  right: '50px',
                  zIndex: 3,
                  width: '34px',
                  height: '34px',
                  borderRadius: '9999px',
                  border: '1px solid rgba(212, 175, 55, 0.35)',
                  background: 'rgba(2, 6, 23, 0.65)',
                  color: '#d4af37',
                  cursor: 'pointer',
                  fontSize: '14px',
                  lineHeight: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 8px 16px rgba(2, 6, 23, 0.35)',
                }}
                title="Edit book"
              >
                ✎
              </button>
              <button
                type="button"
                aria-label={`Delete ${book.title}`}
                onClick={() => deleteBook(book)}
                style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  zIndex: 3,
                  width: '34px',
                  height: '34px',
                  borderRadius: '9999px',
                  border: '1px solid rgba(212, 175, 55, 0.35)',
                  background: 'rgba(2, 6, 23, 0.65)',
                  color: '#d4af37',
                  cursor: 'pointer',
                  fontSize: '15px',
                  lineHeight: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 8px 16px rgba(2, 6, 23, 0.35)',
                }}
                title="Delete book"
              >
                🗑
              </button>
              
              {/* Image Section */}
              <div
                style={{
                  height: '320px',
                  width: '100%',
                  background: failedBookImages[book.id] || !book.image_url
                    ? 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)'
                    : '#020617',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderBottom: '1px solid #1e293b',
                }}
              >
                {!failedBookImages[book.id] && !!book.image_url && (
                  <img
                    src={book.image_url}
                    alt={book.title}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#020617' }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                      setFailedBookImages((prev) => ({ ...prev, [book.id]: true }))
                    }}
                  />
                )}
                {(failedBookImages[book.id] || !book.image_url) && (
                  <span
                    style={{
                      color: 'rgba(226, 232, 240, 0.6)',
                      fontSize: '18px',
                      fontWeight: 500,
                      fontFamily: '"Playfair Display", Georgia, "Times New Roman", serif',
                      textAlign: 'center',
                      padding: '0 20px',
                      letterSpacing: '2px',
                      textTransform: 'uppercase',
                      lineHeight: 1.4,
                      opacity: 0.6,
                    }}
                  >
                    {book.title || 'BOOK'}
                  </span>
                )}
              </div>
  
              {/* Content Section */}
              <div style={{ padding: '20px', flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <h3 style={{ margin: '0 0 5px 0', fontSize: '18px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{book.title}</h3>
                  <p style={{ color: '#64748b', fontSize: '13px', margin: 0 }}>{book.author}</p>
                </div>
  
                {/* ACTION BUTTONS */}
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    className="action-button"
                    onClick={() => openPdfReader(book.pdf_url ?? null)}
                    disabled={!book.pdf_url}
                    style={{
                      flex: 1,
                      padding: '10px',
                      borderRadius: '8px',
                      border: '1px solid #10b981',
                      color: !book.pdf_url ? '#64748b' : '#10b981',
                      backgroundColor: 'transparent',
                      cursor: !book.pdf_url ? 'not-allowed' : 'pointer',
                      fontWeight: 'bold',
                      opacity: !book.pdf_url ? 0.6 : 1,
                    }}
                  >
                    READ PDF
                  </button>
                  <button className="action-button" style={{ flex: 1, padding: '10px', borderRadius: '8px', backgroundColor: '#10b981', color: 'white', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>
                    BUY
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      {activePdfUrl && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            background:
              'radial-gradient(circle, rgba(253, 224, 71, 0.10) 0%, rgba(10, 10, 10, 1) 70%)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <button
            type="button"
            onClick={closePdfReader}
            aria-label="Close reader"
            style={{
              position: 'fixed',
              top: '18px',
              right: '18px',
              width: '44px',
              height: '44px',
              borderRadius: '9999px',
              border: '1px solid rgba(212, 175, 55, 0.35)',
              background: 'rgba(10, 10, 10, 0.45)',
              color: '#d4af37',
              cursor: 'pointer',
              boxShadow: '0 10px 26px rgba(0, 0, 0, 0.55)',
            }}
          >
            ✕
          </button>
          <div
            style={{
              width: '80%',
              height: '90%',
              marginTop: '32px',
              marginBottom: '32px',
              maxHeight: 'calc(100% - 64px)',
              background: '#1a1a1a',
              borderRadius: '16px',
              overflow: 'hidden',
              position: 'relative',
              boxShadow:
                '0 30px 80px rgba(0, 0, 0, 0.75), 0 0 50px rgba(253, 224, 71, 0.05)',
              border: '1px solid rgba(212, 175, 55, 0.08)',
            }}
          >
            {pdfLoading && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '12px',
                  background: 'linear-gradient(180deg, rgba(26, 26, 26, 0.96), rgba(26, 26, 26, 0.86))',
                  zIndex: 1,
                }}
              >
                <div className="pdf-spinner" />
                <div style={{ color: '#e2e8f0', fontWeight: 700, letterSpacing: '0.08em', fontSize: '12px' }}>
                  Loading...
                </div>
              </div>
            )}
            <div
              style={{
                width: '100%',
                height: '100%',
                padding: '24px',
                boxSizing: 'border-box',
                backgroundColor: '#1a1a1a',
              }}
            >
              <iframe
                src={activePdfUrl}
                title="PDF Reader"
                onLoad={() => setPdfLoading(false)}
                style={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                  backgroundColor: '#1a1a1a',
                  filter: 'invert(0.9) hue-rotate(180deg)',
                  transition: 'filter 0.3s ease',
                  borderRadius: '12px',
                  boxShadow: '0 18px 44px rgba(0, 0, 0, 0.55)',
                }}
              />
            </div>
          </div>
        </div>
      )}
      {isAddAuthorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px',
          }}
        >
          <form
            onSubmit={addAuthor}
            style={{
              width: '100%',
              maxWidth: '420px',
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '16px',
              padding: '22px',
              boxShadow: '0 22px 48px rgba(2, 6, 23, 0.55)',
            }}
          >
            <h2 style={{ marginTop: 0, marginBottom: '10px', fontSize: '1.15rem' }}>Add Author</h2>
            <p style={{ marginTop: 0, marginBottom: '16px', color: '#94a3b8', fontSize: '13px' }}>
              Save a favorite author to your sidebar.
            </p>
            <div style={{ display: 'grid', gap: '12px' }}>
              <input
                type="text"
                value={newAuthorForm.name}
                onChange={(e) => onAuthorFormChange('name', e.target.value)}
                placeholder="Author Name"
                required
                style={{ width: '100%', padding: '12px', borderRadius: '10px', backgroundColor: '#1e293b', border: '1px solid #334155', color: 'white' }}
              />
              <input
                type="text"
                value={newAuthorForm.tag}
                onChange={(e) => onAuthorFormChange('tag', e.target.value)}
                placeholder="Role / Tag (Classic Author, Modern, Philosopher...)"
                style={{ width: '100%', padding: '12px', borderRadius: '10px', backgroundColor: '#1e293b', border: '1px solid #334155', color: 'white' }}
              />
            </div>
            {authorSubmitError && (
              <div style={{ marginTop: '14px', color: '#fca5a5', fontSize: '13px' }}>
                Could not add author: {authorSubmitError}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
              <button
                type="button"
                onClick={closeAddAuthorModal}
                disabled={savingAuthor}
                style={{ border: '1px solid #475569', background: 'transparent', color: '#cbd5e1', borderRadius: '8px', padding: '10px 14px', cursor: savingAuthor ? 'not-allowed' : 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAuthor}
                style={{ border: 'none', background: '#d4af37', color: '#0b0f1a', borderRadius: '8px', padding: '10px 14px', cursor: savingAuthor ? 'not-allowed' : 'pointer', fontWeight: 900 }}
              >
                {savingAuthor ? 'Saving...' : 'Save Author'}
              </button>
            </div>
          </form>
        </div>
      )}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px',
          }}
        >
          <form
            onSubmit={saveBook}
            style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '16px',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(2, 6, 23, 0.5)',
              maxHeight: '80vh',
              overflowY: 'auto',
            }}
          >
            <h2 style={{ marginTop: 0, marginBottom: '14px', fontSize: '1.3rem' }}>
              {editingBookId ? 'Edit Book' : 'Add New Book'}
            </h2>
            <p style={{ marginTop: 0, marginBottom: '20px', color: '#94a3b8', fontSize: '13px' }}>
              {editingBookId
                ? 'Update the details and save your changes.'
                : 'Fill in book details to save directly to your Supabase library.'}
            </p>
            <div style={{ display: 'grid', gap: '10px' }}>
              <input
                type="text"
                value={newBookForm.title}
                onChange={(e) => onFormChange('title', e.target.value)}
                placeholder="Title"
                required
                style={{ width: '100%', padding: '12px', borderRadius: '10px', backgroundColor: '#1e293b', border: '1px solid #334155', color: 'white' }}
              />
              <input
                type="text"
                value={newBookForm.author}
                onChange={(e) => onFormChange('author', e.target.value)}
                placeholder="Author"
                required
                style={{ width: '100%', padding: '12px', borderRadius: '10px', backgroundColor: '#1e293b', border: '1px solid #334155', color: 'white' }}
              />
              <input
                type="text"
                value={newBookForm.genre}
                onChange={(e) => onFormChange('genre', e.target.value)}
                placeholder="Genre"
                required
                style={{ width: '100%', padding: '12px', borderRadius: '10px', backgroundColor: '#1e293b', border: '1px solid #334155', color: 'white' }}
              />
              <label
                htmlFor="cover-upload"
                style={{
                  display: 'block',
                  borderRadius: '10px',
                  border: '1px dashed #475569',
                  backgroundColor: '#0f172a',
                  padding: '12px',
                  cursor: uploadingCover ? 'not-allowed' : 'pointer',
                }}
              >
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '6px', letterSpacing: '0.05em', textTransform: 'uppercase', fontWeight: 700 }}>
                  Cover Upload
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ fontSize: '13px', color: '#cbd5e1', lineHeight: 1.4 }}>
                    {uploadingCover ? 'Uploading cover...' : 'Click to upload a cover image'}
                  </div>
                  {coverPreviewUrl && (
                    <img
                      src={coverPreviewUrl}
                      alt="Book cover preview"
                      style={{ width: '48px', height: '64px', objectFit: 'contain', borderRadius: '6px', border: '1px solid #334155', backgroundColor: '#020617', flexShrink: 0 }}
                    />
                  )}
                </div>
                <input
                  id="cover-upload"
                  type="file"
                  accept="image/*"
                  disabled={uploadingCover}
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null
                    onCoverFileSelected(file)
                    e.currentTarget.value = ''
                  }}
                  style={{ display: 'none' }}
                />
              </label>
              {coverPreviewUrl && (
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                  {editingBookId
                    ? 'Current cover loaded. Upload a new image to replace it.'
                    : 'Cover uploaded and ready to save.'}
                </div>
              )}
              {coverUploadError && (
                <div style={{ color: '#fca5a5', fontSize: '12px' }}>
                  Cover upload failed: {coverUploadError}
                </div>
              )}
              <input type="hidden" value={newBookForm.image_url} readOnly />
              {!!newBookForm.image_url && (
                <a
                  href={newBookForm.image_url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: '11px', color: '#94a3b8', textDecoration: 'underline', textUnderlineOffset: '2px' }}
                >
                  View uploaded cover link
                </a>
              )}
              <textarea
                value={newBookForm.description}
                onChange={(e) => onFormChange('description', e.target.value)}
                placeholder="Description"
                style={{ width: '100%', padding: '12px', borderRadius: '10px', backgroundColor: '#1e293b', border: '1px solid #334155', color: 'white', minHeight: '90px', resize: 'none' }}
              />
              <input
                type="url"
                value={newBookForm.pdf_url}
                onChange={(e) => onFormChange('pdf_url', e.target.value)}
                placeholder="PDF URL"
                style={{ width: '100%', padding: '12px', borderRadius: '10px', backgroundColor: '#1e293b', border: '1px solid #334155', color: 'white' }}
              />
            </div>
            {submitError && (
              <div style={{ marginTop: '14px', color: '#fca5a5', fontSize: '13px' }}>
                {submitError}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
              <button
                type="button"
                onClick={closeAddModal}
                disabled={savingBook}
                style={{ border: '1px solid #475569', background: 'transparent', color: '#cbd5e1', borderRadius: '8px', padding: '10px 14px', cursor: savingBook ? 'not-allowed' : 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBook}
                style={{ border: 'none', background: '#10b981', color: 'white', borderRadius: '8px', padding: '10px 14px', cursor: savingBook ? 'not-allowed' : 'pointer', fontWeight: 700 }}
              >
                {savingBook ? 'Saving...' : editingBookId ? 'Save Changes' : 'Save Book'}
              </button>
            </div>
          </form>
        </div>
      )}
      <style jsx>{`
        .book-card {
          transition: all 0.3s ease-in-out;
        }
        .book-card:hover {
          transform: translateY(-8px);
          box-shadow: 0 10px 25px -5px rgba(16, 185, 129, 0.2);
        }
        .author-card {
          transition: all 0.25s ease-in-out;
          border-left: 2px solid transparent;
        }
        .author-card:hover {
          background: #2d3748 !important;
          border-left: 2px solid #10b981;
          box-shadow: inset 4px 0 12px -8px rgba(16, 185, 129, 0.8);
        }
        .action-button {
          transition: transform 0.12s ease-in-out;
        }
        .action-button:active {
          transform: scale(0.96);
        }
        .pdf-spinner {
          width: 34px;
          height: 34px;
          border-radius: 9999px;
          border: 3px solid rgba(15, 23, 42, 0.16);
          border-top-color: rgba(15, 23, 42, 0.75);
          animation: pdfSpin 0.9s linear infinite;
        }
        @keyframes pdfSpin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );}