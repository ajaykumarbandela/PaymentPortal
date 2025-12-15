// Production Webhook Receiver & Real-time Service for Admin Portal
// Handles payment webhooks and broadcasts real-time updates via WebSocket

require('dotenv').config({ path: '.env.webhook' });

const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5002;

// Socket.IO setup for real-time updates
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3002',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// PostgreSQL connection using Neon DB
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

// Test database connection
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('❌ Database connection failed:', err.message);
    process.exit(1);
  } else {
    console.log('✅ Database connected successfully');
  }
});

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3002',
  credentials: true
}));
app.use(express.json());

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`✅ WebSocket client connected: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`❌ WebSocket client disconnected: ${socket.id}`);
  });

  socket.on('error', (error) => {
    console.error('Socket error:', error);
  });
});

// Broadcast payment update to all connected clients
function broadcastPaymentUpdate(payment) {
  io.emit('payment_update', {
    type: 'payment',
    action: 'created',
    data: payment,
    timestamp: new Date().toISOString()
  });
  console.log(`📡 Broadcasted payment update: ${payment.razorpay_payment_id}`);
}

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'admin-portal-api',
    websocket: {
      connected: io.engine.clientsCount,
      enabled: true
    },
    timestamp: new Date().toISOString(),
  });
});

// Webhook endpoint to receive payments from backend
app.post('/api/payments/webhook', async (req, res) => {
  const apiKey = req.headers['x-api-key'];
  
  // Validate API key
  if (!apiKey || apiKey !== process.env.WEBHOOK_API_KEY) {
    console.warn('⚠️  Unauthorized webhook attempt', { ip: req.ip });
    return res.status(401).json({
      success: false,
      error: 'Unauthorized',
    });
  }

  const {
    orderId,
    paymentId,
    amountPaise,
    currency,
    status,
    method,
    email,
    phone,
    description,
    metadata,
    captured,
    capturedAt,
  } = req.body;

  console.log('📥 Received payment webhook:', {
    orderId,
    paymentId,
    amountPaise,
  });

  try {
    // Check if customer exists, create if not
    let customerResult = await pool.query(
      'SELECT id FROM customers WHERE email = $1',
      [email || 'unknown@example.com']
    );

    let customerId;
    if (customerResult.rows.length === 0) {
      const insertCustomer = await pool.query(
        `INSERT INTO customers (id, email, phone, metadata, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, NOW(), NOW())
         RETURNING id`,
        [email || 'unknown@example.com', phone, JSON.stringify(metadata || {})]
      );
      customerId = insertCustomer.rows[0].id;
    } else {
      customerId = customerResult.rows[0].id;
    }

    // Check if order exists, create if not
    let orderResult = await pool.query(
      'SELECT id FROM orders WHERE order_id = $1',
      [orderId]
    );

    let orderIdDb;
    if (orderResult.rows.length === 0) {
      const insertOrder = await pool.query(
        `INSERT INTO orders (id, order_id, customer_id, amount_paise, currency, status, metadata, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, NOW(), NOW())
         RETURNING id`,
        [
          orderId,
          customerId,
          amountPaise,
          currency || 'INR',
          captured ? 'PAID' : 'PENDING_PAYMENT',
          JSON.stringify(metadata || {})
        ]
      );
      orderIdDb = insertOrder.rows[0].id;
    } else {
      orderIdDb = orderResult.rows[0].id;
    }

    // Check if payment already exists
    const existingPayment = await pool.query(
      'SELECT id FROM payments WHERE razorpay_payment_id = $1',
      [paymentId]
    );

    let payment;
    if (existingPayment.rows.length > 0) {
      // Update existing payment
      const updateResult = await pool.query(
        `UPDATE payments
         SET status = $1, method = $2, captured_at = $3, updated_at = NOW(), metadata = $4
         WHERE razorpay_payment_id = $5
         RETURNING *`,
        [
          captured ? 'CAPTURED' : 'AUTHORIZED',
          method ? method.toUpperCase() : 'CARD',
          capturedAt ? new Date(capturedAt) : null,
          JSON.stringify(metadata || {}),
          paymentId
        ]
      );
      payment = updateResult.rows[0];
      console.log('✅ Payment updated:', paymentId);
    } else {
      // Insert new payment
      const insertResult = await pool.query(
        `INSERT INTO payments (
          id, payment_id, razorpay_order_id, razorpay_payment_id,
          order_id, customer_id, amount_paise, currency, status, method,
          captured_at, notes, metadata, created_at, updated_at
         )
         VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW()
         )
         RETURNING *`,
        [
          `pay_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          orderId,
          paymentId,
          orderIdDb,
          customerId,
          amountPaise,
          currency || 'INR',
          captured ? 'CAPTURED' : 'AUTHORIZED',
          method ? method.toUpperCase() : 'CARD',
          capturedAt ? new Date(capturedAt) : null,
          description ? JSON.stringify({ description }) : null,
          JSON.stringify(metadata || {})
        ]
      );
      payment = insertResult.rows[0];
      console.log('✅ Payment created:', paymentId);
    }

    // Update order status if captured
    if (captured) {
      await pool.query(
        'UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2',
        ['PAID', orderIdDb]
      );
    }

    // Get enriched payment data with customer info
    const enrichedPayment = await pool.query(
      `SELECT 
        p.*,
        c.email as customer_email,
        c.phone as customer_phone,
        o.order_id
      FROM payments p
      LEFT JOIN customers c ON p.customer_id = c.id
      LEFT JOIN orders o ON p.order_id = o.id
      WHERE p.razorpay_payment_id = $1`,
      [paymentId]
    );

    // Broadcast real-time update to all connected WebSocket clients
    if (enrichedPayment.rows.length > 0) {
      broadcastPaymentUpdate(enrichedPayment.rows[0]);
    }

    res.json({
      success: true,
      data: payment,
      meta: {
        timestamp: new Date().toISOString(),
        realtime: true
      },
    });
  } catch (error) {
    console.error('❌ Failed to process payment webhook:', error);

    res.status(500).json({
      success: false,
      error: error.message,
      note: 'Payment received but processing failed',
    });
  }
});

// GET /api/payments - List all payments with filters
app.get('/api/payments', async (req, res) => {
  try {
    const {
      page = 1,
      perPage = 50,
      status,
      method,
      search,
      startDate,
      endDate,
      minAmount,
      maxAmount,
      customerEmail,
    } = req.query;

    let query = `
      SELECT 
        p.*,
        c.email as customer_email,
        c.phone as customer_phone,
        o.order_id,
        o.amount_paise as order_amount
      FROM payments p
      LEFT JOIN customers c ON p.customer_id = c.id
      LEFT JOIN orders o ON p.order_id = o.id
      WHERE 1=1
    `;
    
    const params = [];
    let paramIndex = 1;

    if (status) {
      query += ` AND p.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (method) {
      query += ` AND p.method = $${paramIndex}`;
      params.push(method);
      paramIndex++;
    }

    if (search) {
      query += ` AND (p.razorpay_payment_id ILIKE $${paramIndex} OR c.email ILIKE $${paramIndex} OR o.order_id ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    if (customerEmail) {
      query += ` AND c.email ILIKE $${paramIndex}`;
      params.push(`%${customerEmail}%`);
      paramIndex++;
    }

    if (startDate) {
      query += ` AND p.created_at >= $${paramIndex}`;
      params.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      query += ` AND p.created_at <= $${paramIndex}`;
      params.push(endDate);
      paramIndex++;
    }

    if (minAmount) {
      query += ` AND p.amount_paise >= $${paramIndex}`;
      params.push(Number(minAmount) * 100);
      paramIndex++;
    }

    if (maxAmount) {
      query += ` AND p.amount_paise <= $${paramIndex}`;
      params.push(Number(maxAmount) * 100);
      paramIndex++;
    }

    // Count total
    const countQuery = `SELECT COUNT(*) FROM (${query}) AS filtered`;
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Add pagination
    query += ` ORDER BY p.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(perPage, (page - 1) * perPage);

    const result = await pool.query(query, params);

    res.json({
      data: result.rows,
      meta: {
        total,
        page: parseInt(page),
        perPage: parseInt(perPage),
        totalPages: Math.ceil(total / perPage),
      },
    });
  } catch (error) {
    console.error('❌ Failed to fetch payments:', error);
    res.status(500).json({
      error: 'Failed to fetch payments',
      message: error.message,
    });
  }
});

// GET /api/payments/:id - Get single payment
app.get('/api/payments/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT 
        p.*,
        c.email as customer_email,
        c.phone as customer_phone,
        o.order_id,
        o.amount_paise as order_amount
      FROM payments p
      LEFT JOIN customers c ON p.customer_id = c.id
      LEFT JOIN orders o ON p.order_id = o.id
      WHERE p.id = $1 OR p.razorpay_payment_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Payment not found',
      });
    }

    res.json({
      data: result.rows[0],
    });
  } catch (error) {
    console.error('❌ Failed to fetch payment:', error);
    res.status(500).json({
      error: 'Failed to fetch payment',
      message: error.message,
    });
  }
});

// Start server
server.listen(PORT, () => {
  console.log(`\n🚀 Admin Portal API Server started`);
  console.log(`📍 Health check: http://localhost:${PORT}/health`);
  console.log(`📥 Webhook endpoint: http://localhost:${PORT}/api/payments/webhook`);
  console.log(`📊 Payments API: http://localhost:${PORT}/api/payments`);
  console.log(`🔌 WebSocket server: Ready for real-time connections`);
  console.log(`\n✨ Server is ready to handle payment updates in real-time!\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('\n🛑 SIGTERM received, shutting down gracefully...');
  server.close(() => {
    pool.end(() => {
      console.log('✅ Server closed');
      process.exit(0);
    });
  });
});
