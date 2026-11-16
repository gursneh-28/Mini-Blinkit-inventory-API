import { useEffect, useState } from 'react'
import './App.css'

async function api(path, options = {}) {
  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

  const res = await fetch(`${apiBaseUrl}/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw new Error(data?.error?.message || 'Something went wrong')
  }

  return data
}

function formatDate(date) {
  if (!date) return 'N/A'
  const parsedDate = new Date(date)
  return Number.isNaN(parsedDate.getTime()) ? 'N/A' : parsedDate.toLocaleString()
}

export default function App() {
  const [products, setProducts] = useState([])

  // Separate quantity inputs for each action
  const [reserveQty, setReserveQty] = useState({})
  const [buyQty, setBuyQty] = useState({})
  const [restockQty, setRestockQty] = useState({})

  // Reservation history is loaded from PostgreSQL through the API.
  const [reservations, setReservations] = useState([])
  const [visibleReservationCount, setVisibleReservationCount] = useState(5)
  const [msg, setMsg] = useState(null)

  const [form, setForm] = useState({
    name: '',
    category: '',
    price: '',
    stock_qty: '',
  })

  const notify = (type, text) => setMsg({ type, text })

  // Load products from the backend
  const load = async () => {
    try {
      const data = await api('/products')
      setProducts(Array.isArray(data) ? data : [])
    } catch (e) {
      notify('error', e.message)
    }
  }

  // Load the complete, persistent reservation history from the backend
  const loadReservations = async () => {
    try {
      const data = await api('/reservations')
      setReservations(Array.isArray(data) ? data : [])
    } catch (e) {
      notify('error', `Could not load reservation history: ${e.message}`)
    }
  }

  // Show reservations in batches of five
  const visibleReservations = reservations.slice(0, visibleReservationCount)

  // Refresh both products and reservation history after an operation
  const refreshData = async () => {
    await Promise.all([load(), loadReservations()])
  }

  useEffect(() => {
    refreshData()
  }, [])

  // Add a new product
  const addProduct = async (e) => {
    e.preventDefault()

    try {
      await api('/products', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          category: form.category.trim(),
          price: Number(form.price),
          stock_qty: Number(form.stock_qty),
        }),
      })

      setForm({
        name: '',
        category: '',
        price: '',
        stock_qty: '',
      })

      notify('success', 'Product added successfully')
      await refreshData()
    } catch (e) {
      notify('error', e.message)
    }
  }

  // Restock an existing product
  const restock = async (p) => {
    const quantity = Number(restockQty[p.id] || 0)

    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 1000000) {
      notify('error', 'Enter a valid restock quantity')
      return
    }

    try {
      const updated = await api(`/products/${p.id}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      })

      setRestockQty((prev) => ({
        ...prev,
        [p.id]: '',
      }))

      notify(
        'success',
        `${p.name} restocked. Available stock: ${updated.available_qty}`
      )

      await refreshData()
    } catch (e) {
      notify('error', e.message)
    }
  }

  // Reserve stock
  const reserve = async (p) => {
    const quantity = Number(reserveQty[p.id] ?? 1)

    if (!Number.isInteger(quantity) || quantity <= 0) {
      notify('error', 'Enter a valid reservation quantity')
      return
    }

    try {
      const data = await api('/reservations', {
        method: 'POST',
        body: JSON.stringify({
          product_id: p.id,
          quantity,
        }),
      })

      const r = data.reservation ?? data

      setReserveQty((prev) => ({
        ...prev,
        [p.id]: 1,
      }))

      notify(
        'success',
        `Reserved ${r.quantity} x ${p.name} (reservation #${r.id})`
      )

      await refreshData()
    } catch (e) {
      notify('error', e.message)
    }
  }

  // Buy Now: reserve stock and immediately confirm it
  const buyNow = async (p) => {
    const quantity = Number(buyQty[p.id] ?? 1)

    if (!Number.isInteger(quantity) || quantity <= 0) {
      notify('error', 'Enter a valid purchase quantity')
      return
    }

    let reservation = null

    try {
      // Step 1: Create reservation
      const reserved = await api('/reservations', {
        method: 'POST',
        body: JSON.stringify({
          product_id: p.id,
          quantity,
        }),
      })

      reservation = reserved.reservation ?? reserved

      // Step 2: Confirm reservation
      await api(`/reservations/${reservation.id}/confirm`, {
        method: 'POST',
      })

      setBuyQty((prev) => ({
        ...prev,
        [p.id]: 1,
      }))

      notify(
        'success',
        `Purchase successful! ${quantity} x ${p.name}. Total stock updated.`
      )

      await refreshData()
    } catch (e) {
      if (reservation) {
        notify(
          'error',
          `Purchase confirmation failed. Reservation #${reservation.id} may still be HELD. Check My Reservations before retrying.`
        )
      } else {
        notify('error', e.message)
      }

      // Reload history even if confirmation failed. The reservation may
      // have been created successfully and should remain visible in the UI.
      await refreshData()
    }
  }

  // Confirm or release a reservation
  const act = async (r, action) => {
    try {
      const data = await api(`/reservations/${r.id}/${action}`, {
        method: 'POST',
      })

      const updated = data.reservation ?? data
      notify('success', `Reservation #${r.id} ${updated.status}`)

      await refreshData()
    } catch (e) {
      notify('error', e.message)
      await loadReservations()
    }
  }

  return (
    <div className="app">
      <h1>Mini Blinkit Inventory</h1>

      {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}

      {/* Add Product */}
      <h2>Add Product</h2>

      <form className="card row" onSubmit={addProduct}>
        <input
          placeholder="Name"
          value={form.name}
          required
          maxLength="150"
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />

        <input
          placeholder="Category"
          value={form.category}
          required
          maxLength="100"
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        />

        <input
          type="number"
          min="0"
          max="99999999.99"
          step="0.01"
          placeholder="Price"
          value={form.price}
          required
          onChange={(e) => setForm({ ...form, price: e.target.value })}
        />

        <input
          type="number"
          min="0"
          max="1000000"
          step="1"
          placeholder="Initial Stock"
          value={form.stock_qty}
          required
          onChange={(e) => setForm({ ...form, stock_qty: e.target.value })}
        />

        <button type="submit">Add Product</button>
      </form>

      {/* Products */}
      <h2>Products</h2>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Price</th>
              <th>Total</th>
              <th>Reserved</th>
              <th>Available</th>
              <th>Status</th>
              <th>Inventory Actions</th>
            </tr>
          </thead>

          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.name}</strong>
                  <div className="category-label">{p.category}</div>
                </td>

                <td>₹{p.price}</td>
                <td>{p.stock_qty}</td>
                <td>{p.reserved_qty}</td>
                <td>{p.available_qty}</td>

                {/* Stock Status */}
                <td>
                  <span
                    className={`stock-status ${
                      p.available_qty === 0
                        ? 'out-of-stock'
                        : p.available_qty <= 10
                          ? 'low-stock'
                          : 'in-stock'
                    }`}
                  >
                    {p.available_qty === 0
                      ? 'Out of Stock'
                      : p.available_qty <= 10
                        ? 'Low Stock'
                        : 'In Stock'}
                  </span>
                </td>

                {/* Inventory Actions */}
                <td>
                  <div className="inventory-actions">
                    {/* Restock */}
                    <div className="action-group">
                      <input
                        type="number"
                        min="1"
                        max="1000000"
                        className="qty"
                        placeholder="Qty"
                        value={restockQty[p.id] ?? ''}
                        onChange={(e) =>
                          setRestockQty((prev) => ({
                            ...prev,
                            [p.id]: e.target.value,
                          }))
                        }
                      />

                      <button type="button" onClick={() => restock(p)}>
                        Restock
                      </button>
                    </div>

                    {/* Reserve */}
                    <div className="action-group">
                      <input
                        type="number"
                        min="1"
                        max={p.available_qty}
                        className="qty"
                        value={reserveQty[p.id] ?? 1}
                        onChange={(e) =>
                          setReserveQty((prev) => ({
                            ...prev,
                            [p.id]: e.target.value,
                          }))
                        }
                      />

                      <button
                        type="button"
                        disabled={p.available_qty <= 0}
                        onClick={() => reserve(p)}
                      >
                        Reserve
                      </button>
                    </div>

                    {/* Buy Now */}
                    <div className="action-group">
                      <input
                        type="number"
                        min="1"
                        max={p.available_qty}
                        className="qty"
                        value={buyQty[p.id] ?? 1}
                        onChange={(e) =>
                          setBuyQty((prev) => ({
                            ...prev,
                            [p.id]: e.target.value,
                          }))
                        }
                      />

                      <button
                        type="button"
                        disabled={p.available_qty <= 0}
                        onClick={() => buyNow(p)}
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ))}

            {products.length === 0 && (
              <tr>
                <td colSpan="7">No products yet</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* My Reservations */}
      <h2>My Reservations</h2>
      <p>Reservation history is saved in the database and remains available after refreshing the page.</p>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Product</th>
              <th>Category</th>
              <th>Qty</th>
              <th>Status</th>
              <th>Created At</th>
              <th>Expires At</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {visibleReservations.map((r) => (
              <tr key={r.id}>
                <td>#{r.id}</td>
                <td>{r.product_name || `Product #${r.product_id}`}</td>
                <td>{r.product_category || 'N/A'}</td>
                <td>{r.quantity}</td>
                <td>{r.status}</td>
                <td>{formatDate(r.created_at)}</td>
                <td>{formatDate(r.expires_at)}</td>
                <td>
                  <div className="action-group">
                    {r.status === 'HELD' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => act(r, 'confirm')}
                        >
                          Confirm
                        </button>

                        <button
                          type="button"
                          className="secondary"
                          onClick={() => act(r, 'release')}
                        >
                          Release
                        </button>
                      </>
                    ) : (
                      <span>
                        {r.status === 'CONFIRMED'
                          ? 'Confirmed'
                          : r.status === 'RELEASED'
                            ? 'Released'
                            : r.status === 'EXPIRED'
                              ? 'Expired'
                              : 'Completed'}
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}

            {reservations.length === 0 && (
              <tr>
                <td colSpan="8">No reservations yet</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {reservations.length > 5 && (
        <div className="reservation-pagination">
          <p>Showing {Math.min(visibleReservationCount, reservations.length)} of {reservations.length} reservations</p>

          {visibleReservationCount < reservations.length && (
            <button
              type="button"
              onClick={() =>
                setVisibleReservationCount((count) => count + 5)
              }
            >
              View more ({reservations.length - visibleReservationCount} remaining)
            </button>
          )}

          {visibleReservationCount > 5 && (
            <button
              type="button"
              className="secondary"
              onClick={() => setVisibleReservationCount(5)}
            >
              Show less
            </button>
          )}
        </div>
      )}
    </div>
  )
}
