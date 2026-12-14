import { useState, useEffect, useMemo, useCallback } from 'react';
import Modal from './Modal';
import { useStore } from '../store/useStore';
import { StickyNote, Hourglass, Pin, Trash2, X, Minus, Search, Check } from 'lucide-react';

const SIZES    = ['Small', 'Normal', 'Large', 'Huge'];
const SIZE_MAP = { Small: '0.78rem', Normal: '0.9rem', Large: '1.1rem', Huge: '1.4rem' };
const emptyForm = { title: '', content: '', size: 'Normal', pinned: false };

export default function FloatingNotes() {
  const [isOpen,    setIsOpen]    = useState(false);
  const [minimized, setMinimized] = useState(false);
  
  const notes       = useStore((s) => s.notes);
  const loading     = useStore((s) => s.loading);
  const addNote     = useStore((s) => s.addNote);
  const updateNote  = useStore((s) => s.updateNote);
  const deleteNote  = useStore((s) => s.deleteNote);

  const [search,    setSearch]    = useState('');
  const [showAdd,   setShowAdd]   = useState(false);
  const [editNote,  setEditNote]  = useState(null);
  const [deleteId,  setDeleteId]  = useState(null);
  const [form,      setForm]      = useState(emptyForm);
  const [saving,    setSaving]    = useState(false);

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const isDirty = useMemo(() => {
    if (showAdd) {
      return form.title.trim() !== '' || form.content.trim() !== '';
    }
    if (editNote) {
      return form.title !== (editNote.title || '') || 
             form.content !== (editNote.content || '') ||
             form.pinned !== (editNote.pinned || false) ||
             form.size !== (editNote.size || 'Normal');
    }
    return false;
  }, [form, showAdd, editNote]);

  const openAdd  = useCallback(() => { setForm(emptyForm); setShowAdd(true); }, []);
  const openEdit = useCallback((note) => {
    setForm({ title: note.title || '', content: note.content || '', size: note.size || 'Normal', pinned: note.pinned || false });
    setEditNote(note);
  }, []);
  const closeForm = useCallback(() => { setShowAdd(false); setEditNote(null); setForm(emptyForm); }, []);

  const handleBackToList = useCallback(() => {
    if (isDirty) {
      if (!window.confirm('You have unsaved changes in this note. Are you sure you want to discard them and go back?')) return;
    }
    closeForm();
  }, [isDirty, closeForm]);

  const handleSave = useCallback(async () => {
    if (!form.title.trim() && !form.content.trim()) return alert('Please enter a title or content');
    setSaving(true);
    try {
      if (editNote) {
        await updateNote(editNote.id, form);
      } else {
        await addNote(form);
      }
      closeForm();
    } catch (err) {
      alert('Error saving note: ' + err.message);
    } finally {
      setSaving(false);
    }
  }, [form, editNote, updateNote, addNote, closeForm]);

  const handleDelete = useCallback(async (id) => {
    try {
      await deleteNote(id);
      setDeleteId(null);
    } catch (err) {
      alert('Error deleting note: ' + err.message);
    }
  }, [deleteNote]);

  const handleTogglePin = useCallback((note) => {
    updateNote(note.id, { pinned: !note.pinned });
  }, [updateNote]);

  const handleCloseX = useCallback(() => {
    if (isDirty) {
      if (!window.confirm('You have unsaved changes in your note. Discard them?')) return;
    }
    setIsOpen(false);
    setMinimized(false);
    closeForm();
  }, [isDirty, closeForm]);

  const toggleDrawer = useCallback(() => {
    if (!isOpen) {
      setIsOpen(true);
      setMinimized(false);
    } else {
      setMinimized(!minimized);
    }
  }, [isOpen, minimized]);

  const filtered = notes.filter(n => 
    search === '' || 
    n.title?.toLowerCase().includes(search.toLowerCase()) || 
    n.content?.toLowerCase().includes(search.toLowerCase())
  );

  const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  useEffect(() => {
    if (!isOpen || deleteId) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') handleCloseX();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, deleteId, handleCloseX]);

  return (
    <>
      <button className="notes-trigger-btn" onClick={toggleDrawer} style={{ zIndex: 10001 }}>
        <StickyNote size={14} /> NOTES
      </button>

      {isOpen && !minimized && (
        <div className="notes-drawer-overlay">
          <div className="notes-drawer">
            <div className="notes-drawer-header">
              <div className="flex items-center gap-3">
                <StickyNote size={24} color="var(--gold)" />
                <h2 style={{ fontFamily: 'Cinzel,serif', color: 'var(--gold)', letterSpacing: '0.1em', fontSize: '1.2rem' }}>Quick Notes</h2>
              </div>
              <div className="notes-controls">
                <button className="note-control-btn" onClick={() => setMinimized(true)} title="Minimize">
                  <Minus size={20} />
                </button>
                <button className="note-control-btn close" onClick={handleCloseX} title="Close">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="notes-drawer-content">
              {(showAdd || editNote) ? (
                <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 20, animation: 'fadeIn 0.2s ease' }}>
                  <div className="flex items-center justify-between">
                    <button className="btn btn-outline btn-sm" onClick={handleBackToList}>← Back to List</button>
                    <div style={{ fontFamily: 'Cinzel,serif', color: 'var(--gold)', fontWeight: 700 }}>
                      {editNote ? 'Editing Note' : 'Creating New Note'}
                    </div>
                    <button className="btn btn-gold" onClick={handleSave} disabled={saving}>
                      {saving ? 'Saving...' : 'Save Note'}
                    </button>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Heading</label>
                    <input className="form-control" value={form.title} onChange={e => setField('title', e.target.value)}
                      placeholder="Note heading..." style={{ fontFamily: 'Cinzel,serif', fontSize: '1.4rem', padding: '12px 16px' }} autoFocus />
                  </div>

                  <div className="flex gap-10 items-start" style={{ marginBottom: 20 }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Text Size</label>
                      <div className="flex gap-2">
                        {SIZES.map(s => (
                          <button key={s} className={`btn btn-sm ${form.size === s ? 'btn-gold' : 'btn-outline'}`}
                            onClick={() => setField('size', s)} style={{ fontSize: SIZE_MAP[s] }}>
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Priority</label>
                      <div className="custom-checkbox-wrap" onClick={() => setField('pinned', !form.pinned)}>
                        <div className={`custom-checkbox ${form.pinned ? 'checked' : ''}`}>
                          <Check className="custom-checkbox-icon" size={14} strokeWidth={4} />
                        </div>
                        <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Pin size={16} /> Pin to top
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label">Content</label>
                    <textarea className="form-control" value={form.content} onChange={e => setField('content', e.target.value)}
                      placeholder="Write your note here..." 
                      style={{ 
                        fontSize: SIZE_MAP[form.size] || '1rem', 
                        lineHeight: 1.8, 
                        flex: 1, 
                        minHeight: '40vh',
                        resize: 'none',
                        background: 'rgba(255,255,255,0.02)'
                      }} />
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-6 gap-4">
                    <div className="search-wrap" style={{ flex: 1, maxWidth: 400 }}>
                      <Search className="search-icon" size={16} />
                      <input className="form-control" placeholder="Search saved notes..." value={search} onChange={e => setSearch(e.target.value)} />
                    </div>
                    <button className="btn btn-gold" onClick={openAdd}>+ New Note</button>
                  </div>

                  {loading ? (
                    <div className="empty-state"><Hourglass size={32} className="spin" /> Loading...</div>
                  ) : filtered.length === 0 ? (
                    <div className="empty-state">
                      <StickyNote size={48} style={{ opacity: 0.2 }} />
                      <p>{search ? 'No notes match your search.' : 'No notes yet. Start writing!'}</p>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
                      {filtered.map(note => (
                        <div key={note.id} className="card" 
                          style={{ 
                            position: 'relative', 
                            borderColor: note.pinned ? 'var(--gold)' : 'var(--border)',
                            transition: 'transform 0.2s',
                            cursor: 'pointer'
                          }}
                          onClick={() => openEdit(note)}
                        >
                          {note.pinned && <Pin size={12} fill="var(--gold)" style={{ position: 'absolute', top: 12, right: 12, color: 'var(--gold)' }} />}
                          {note.title && <div style={{ fontFamily: 'Cinzel,serif', fontWeight: 700, color: 'var(--gold)', marginBottom: 8, fontSize: '1rem' }}>{note.title}</div>}
                          <div style={{ fontSize: SIZE_MAP[note.size] || '0.9rem', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', maxHeight: 120, overflow: 'hidden', opacity: 0.9 }}>
                            {note.content}
                          </div>
                          <div className="flex items-center justify-between mt-4 pt-3" style={{ borderTop: '1px solid var(--border)' }} onClick={e => e.stopPropagation()}>
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{fmtDate(note.updated_at || note.created_at)}</span>
                            <div className="flex gap-2">
                              <button className="note-control-btn" onClick={() => handleTogglePin(note)} title={note.pinned ? 'Unpin' : 'Pin'}>
                                <Pin size={14} fill={note.pinned ? "var(--gold)" : "none"} color={note.pinned ? "var(--gold)" : "currentColor"} />
                              </button>
                              <button className="note-control-btn close" onClick={() => setDeleteId(note.id)} title="Delete Note">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {deleteId && !minimized && isOpen && (
        <Modal title="Delete Note" onClose={() => setDeleteId(null)} size="sm">
          <div className="modal-body" style={{ textAlign: 'center', padding: '24px' }}>
            <Trash2 size={48} style={{ margin: '0 auto', color: 'var(--danger)', marginBottom: 12 }} />
            <p style={{ color: 'var(--text-secondary)' }}>Are you sure you want to delete this note?</p>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline" onClick={() => setDeleteId(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => handleDelete(deleteId)}>Delete</button>
          </div>
        </Modal>
      )}
    </>
  );
}
