const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();

// Middleware
app.use(express.json());
app.use(cors());
app.use(express.static('public'));

// MongoDB Connection with your actual credentials
const MONGODB_URI = `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@asha.smyb3zr.mongodb.net/smartlogin?retryWrites=true&w=majority&appName=asha`;

console.log('Attempting to connect to MongoDB...');
console.log('Connection URL:', `mongodb+srv://${process.env.DB_USERNAME}:*******@asha.smyb3zr.mongodb.net/`);

mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('✅ MongoDB connected successfully to cluster: asha.smyb3zr.mongodb.net');
  console.log('✅ Database: smartlogin');
  console.log('✅ App Name: asha');
})
.catch(err => {
  console.error('❌ MongoDB connection error:', err.message);
  console.log('💡 Troubleshooting tips:');
  console.log('1. Check if your IP is whitelisted in MongoDB Atlas');
  console.log('2. Verify your username and password in .env file');
  console.log('3. Check if the database "smartlogin" exists');
  console.log('4. Make sure your network allows outbound connections');
});

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  name: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

// Message Schema
const messageSchema = new mongoose.Schema({
  sender: { type: String, required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
});

// Models
const User = mongoose.model('User', userSchema);
const Message = mongoose.model('Message', messageSchema);

// Initialize demo data
async function initializeDemoData() {
  try {
    console.log('📊 Initializing demo data...');
    
    // Check if users already exist
    const userCount = await User.countDocuments();
    
    if (userCount === 0) {
      // Create demo users
      const demoUsers = [
        {
          username: 'user',
          password: await bcrypt.hash('user123', 10),
          role: 'user',
          name: 'John Doe'
        },
        {
          username: 'admin', 
          password: await bcrypt.hash('admin123', 10),
          role: 'admin',
          name: 'Admin User'
        }
      ];
      
      await User.insertMany(demoUsers);
      console.log('✅ Demo users created');
      console.log('   👤 User: user / user123');
      console.log('   👑 Admin: admin / admin123');
    } else {
      console.log('✅ Users already exist in database');
    }

    // Check if messages already exist
    const messageCount = await Message.countDocuments();
    
    if (messageCount === 0) {
      // Create demo messages
      const demoMessages = [
        {
          sender: 'John Doe',
          content: 'Hello, I have a question about my account settings.',
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000)
        },
        {
          sender: 'Sarah Johnson',
          content: 'The new feature is working great! Thanks for the update.',
          timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000)
        },
        {
          sender: 'Admin',
          content: 'System maintenance scheduled for Saturday at 2 AM.',
          timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000)
        }
      ];
      
      await Message.insertMany(demoMessages);
      console.log('✅ Demo messages created');
    } else {
      console.log('✅ Messages already exist in database');
    }
  } catch (error) {
    console.error('❌ Error initializing demo data:', error);
  }
}

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Health check
app.get('/api/health', async (req, res) => {
  try {
    const dbStatus = mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected';
    const userCount = await User.countDocuments();
    const messageCount = await Message.countDocuments();
    
    res.json({ 
      status: 'OK', 
      database: dbStatus,
      users: userCount,
      messages: messageCount,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.json({ 
      status: 'Error', 
      database: 'Disconnected',
      error: error.message 
    });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password, role } = req.body;
    
    console.log(`🔐 Login attempt: ${username}, role: ${role}`);
    
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ 
        success: false,
        error: 'User not found' 
      });
    }
    
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ 
        success: false,
        error: 'Invalid password' 
      });
    }
    
    if (user.role !== role) {
      return res.status(400).json({ 
        success: false,
        error: 'Role mismatch' 
      });
    }
    
    res.json({
      success: true,
      user: {
        _id: user._id,
        username: user.username,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Server error' 
    });
  }
});

// Get Messages
app.get('/api/messages', async (req, res) => {
  try {
    const messages = await Message.find().sort({ timestamp: -1 });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Add Message
app.post('/api/messages', async (req, res) => {
  try {
    const { sender, content } = req.body;
    
    const message = new Message({
      sender,
      content
    });
    
    await message.save();
    res.json(message);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get Stats
app.get('/api/stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalMessages = await Message.countDocuments();
    const engagementRate = Math.min(95, Math.floor((totalMessages / Math.max(totalUsers, 1)) * 20) + 75);
    
    res.json({
      totalUsers,
      totalMessages,
      engagementRate,
      systemAlerts: Math.floor(Math.random() * 5) + 1
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Start server
const PORT = process.env.PORT || 3000;

app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`🌐 Access your app at: http://localhost:${PORT}`);
  console.log(`🔍 Health check: http://localhost:${PORT}/api/health`);
  
  // Wait a bit for MongoDB connection to establish
  setTimeout(async () => {
    if (mongoose.connection.readyState === 1) {
      await initializeDemoData();
    } else {
      console.log('⏳ MongoDB not connected yet. Demo data will be created when connection is established.');
      
      // Try to initialize when connection is ready
      mongoose.connection.on('connected', async () => {
        console.log('🔄 MongoDB connected, initializing demo data...');
        await initializeDemoData();
      });
    }
  }, 2000);
});