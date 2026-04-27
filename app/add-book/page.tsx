'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function AddBook() {
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [genre, setGenre] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('') // New State
  const [loading, setLoading] = useState(false)

  async function handleAddBook() {
    if (!title) return alert('Please enter at least a title')
    
    setLoading(true)
    const { error } = await supabase
      .from('books')
      .insert([{ title, author, genre, description, image_url: imageUrl }])

    if (error) {
      alert('Error: ' + error.message)
    } else {
      alert('Book saved!')
      setTitle(''); setAuthor(''); setGenre(''); setDescription(''); setImageUrl('')
    }
    setLoading(false)
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div style={{ width: '100%', maxWidth: '450px', backgroundColor: '#1e293b', padding: '30px', borderRadius: '16px', border: '1px solid #334155' }}>
        <h1 style={{ color: 'white', fontSize: '24px', marginBottom: '25px', textAlign: 'center' }}>Add New Book</h1>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div>
            <label style={labelStyle}>TITLE</label>
            <input placeholder="The Midnight Library" value={title} onChange={(e) => setTitle(e.target.value)} style={inputStyle} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div>
              <label style={labelStyle}>AUTHOR</label>
              <input placeholder="Matt Haig" value={author} onChange={(e) => setAuthor(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>GENRE</label>
              <input placeholder="Fiction" value={genre} onChange={(e) => setGenre(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div>
            <label style={labelStyle}>COVER IMAGE URL</label>
            <input placeholder="https://images.com/cover.jpg" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} style={inputStyle} />
          </div>

          <div>
            <label style={labelStyle}>DESCRIPTION</label>
            <textarea placeholder="What's the story?" value={description} onChange={(e) => setDescription(e.target.value)} style={{ ...inputStyle, minHeight: '80px', resize: 'none' }} />
          </div>

          <button onClick={handleAddBook} disabled={loading} style={buttonStyle}>
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

const labelStyle = { color: '#94a3b8', fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '6px' }
const inputStyle = { width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #334155', backgroundColor: '#0f172a', color: 'white', outline: 'none', boxSizing: 'border-box' as const }
const buttonStyle = { marginTop: '10px', padding: '12px', cursor: 'pointer', backgroundColor: '#10b981', color: 'white', fontWeight: 'bold', border: 'none', borderRadius: '8px' }