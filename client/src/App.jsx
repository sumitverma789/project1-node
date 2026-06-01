import { useEffect, useState } from 'react';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/users`;

function App() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', age: '' });
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchUsers();
  }, []);

  async function fetchUsers() {
    try {
      const response = await fetch(API_URL);
      const data = await response.json();
      setUsers(data);
    } catch (error) {
      setMessage('Failed to load users.');
    }
  }

  function updateForm(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function saveUser(event) {
    event.preventDefault();
    if (!form.name || !form.email) {
      setMessage('Name and email are required.');
      return;
    }

    const payload = { name: form.name, email: form.email, age: form.age ? Number(form.age) : null };

    try {
      const response = await fetch(editingId ? `${API_URL}/${editingId}` : API_URL, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save user.');
      }

      await fetchUsers();
      setForm({ name: '', email: '', age: '' });
      setEditingId(null);
      setMessage(editingId ? 'User updated.' : 'User added.');
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function deleteUser(id) {
    try {
      const response = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error('Failed to delete user.');
      }
      await fetchUsers();
      setMessage('User deleted.');
    } catch (error) {
      setMessage(error.message);
    }
  }

  function editUser(user) {
    setEditingId(user.id);
    setForm({ name: user.name, email: user.email, age: user.age ?? '' });
    setMessage('Editing user. Make changes and submit.');
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({ name: '', email: '', age: '' });
    setMessage('');
  }

  return (
    <div className="app-container">
      <header>
        <h1>Basic User CRUD</h1>
      </header>

      <section className="form-panel">
        <h2>{editingId ? 'Edit User' : 'Add User'}</h2>
        {message && <p className="message">{message}</p>}
        <form onSubmit={saveUser}>
          <label>
            Name
            <input value={form.name} onChange={(e) => updateForm('name', e.target.value)} />
          </label>
          <label>
            Email
            <input value={form.email} onChange={(e) => updateForm('email', e.target.value)} />
          </label>
          <label>
            Age
            <input type="number" value={form.age} onChange={(e) => updateForm('age', e.target.value)} />
          </label>
          <div className="actions">
            <button type="submit">{editingId ? 'Update' : 'Add'}</button>
            {editingId && (
              <button type="button" className="secondary" onClick={cancelEdit}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="list-panel">
        <h2>User List</h2>
        {users.length === 0 ? (
          <p>No users yet. Add one above.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Age</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.id}</td>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>{user.age ?? '-'}</td>
                  <td>
                    <button onClick={() => editUser(user)}>Edit</button>
                    <button className="danger" onClick={() => deleteUser(user.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export default App;
