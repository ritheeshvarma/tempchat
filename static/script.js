document.addEventListener('DOMContentLoaded', function() {
    // DOM elements
    const welcomeScreen = document.getElementById('welcome-screen');
    const chatInterface = document.getElementById('chat-interface');
    const usernameInput = document.getElementById('username-input');
    const roomCodeInput = document.getElementById('room-code-input');
    const createRoomBtn = document.getElementById('create-room-btn');
    const joinRoomBtn = document.getElementById('join-room-btn');
    const roomCodeDisplay = document.getElementById('room-code-display');
    const backBtn = document.getElementById('back-btn');
    const chatMessages = document.getElementById('chat-messages');
    const messageInput = document.getElementById('message-input');
    const sendBtn = document.getElementById('send-btn');
    const roomName = document.getElementById('room-name');
    const participantCount = document.getElementById('participant-count');
    
    let socket = null;
    let currentRoom = null;
    let currentUsername = null;
    
    // Create a new room
    createRoomBtn.addEventListener('click', function() {
        currentUsername = usernameInput.value.trim();
        if (!currentUsername) {
            alert('Please enter your name');
            return;
        }
        
        fetch('/create_room')
            .then(response => response.json())
            .then(data => {
                currentRoom = data.room_code;
                roomCodeDisplay.textContent = `Room Code: ${currentRoom}`;
                roomCodeDisplay.style.display = 'block';
                
                // Connect to the room
                connectToRoom();
            })
            .catch(error => {
                console.error('Error creating room:', error);
                alert('Failed to create room. Please try again.');
            });
    });
    
    // Join an existing room
    joinRoomBtn.addEventListener('click', function() {
        currentUsername = usernameInput.value.trim();
        const roomCode = roomCodeInput.value.trim().toUpperCase();
        
        if (!currentUsername) {
            alert('Please enter your name');
            return;
        }
        
        if (!roomCode) {
            alert('Please enter a room code');
            return;
        }
        
        currentRoom = roomCode;
        connectToRoom();
    });
    
    // Connect to the room via SocketIO
    function connectToRoom() {
        socket = io();
        
        socket.on('connect', function() {
            // Join the room
            socket.emit('join', {
                room_code: currentRoom,
                username: currentUsername
            });
            
            // Show chat interface
            welcomeScreen.style.display = 'none';
            chatInterface.style.display = 'flex';
            roomName.textContent = `Room: ${currentRoom}`;
        });
        
        // Handle incoming messages
        socket.on('receive_message', function(data) {
            addMessage(data, false);
        });
        
        // Handle message history
        socket.on('message_history', function(data) {
            chatMessages.innerHTML = '';
            data.messages.forEach(message => {
                const isOwnMessage = message.username === currentUsername;
                addMessage(message, isOwnMessage);
            });
        });
        
        // Handle user joined/left events
        socket.on('user_joined', function(data) {
            addSystemMessage(`${data.username} joined the chat`);
            updateParticipantCount(data.users);
        });
        
        socket.on('user_left', function(data) {
            addSystemMessage(`${data.username} left the chat`);
            updateParticipantCount(data.users);
        });
        
        // Handle errors
        socket.on('error', function(data) {
            alert(data.message);
            socket.disconnect();
            resetUI();
        });
        
        // Handle disconnect
        socket.on('disconnect', function() {
            resetUI();
        });
    }
    
    // Send a message
    function sendMessage() {
        const message = messageInput.value.trim();
        if (!message) return;
        
        socket.emit('send_message', {
            message: message
        });
        
        // Clear input
        messageInput.value = '';
    }
    
    sendBtn.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    
    // Add a message to the chat
    function addMessage(data, isOwnMessage) {
        const messageElement = document.createElement('div');
        messageElement.className = `message ${isOwnMessage ? 'sent' : 'received'}`;
        
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        messageContent.textContent = data.message;
        
        const messageInfo = document.createElement('div');
        messageInfo.className = 'message-info';
        
        const timestamp = new Date(data.timestamp).toLocaleTimeString();
        messageInfo.textContent = `${data.username} • ${timestamp}`;
        
        messageElement.appendChild(messageContent);
        messageElement.appendChild(messageInfo);
        
        chatMessages.appendChild(messageElement);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    
    // Add a system message
    function addSystemMessage(text) {
        const systemMessage = document.createElement('div');
        systemMessage.className = 'system-message';
        systemMessage.textContent = text;
        systemMessage.style.textAlign = 'center';
        systemMessage.style.color = '#8696a0';
        systemMessage.style.margin = '10px 0';
        systemMessage.style.fontSize = '13px';
        
        chatMessages.appendChild(systemMessage);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    
    // Update participant count
    function updateParticipantCount(users) {
        const count = users.length;
        participantCount.textContent = `${count} participant${count !== 1 ? 's' : ''}`;
    }
    
    // Go back to welcome screen
    backBtn.addEventListener('click', function() {
        if (socket) {
            socket.disconnect();
        }
        resetUI();
    });
    
    // Reset UI to initial state
    function resetUI() {
        welcomeScreen.style.display = 'flex';
        chatInterface.style.display = 'none';
        roomCodeDisplay.style.display = 'none';
        chatMessages.innerHTML = '';
        messageInput.value = '';
        currentRoom = null;
        socket = null;
    }
});