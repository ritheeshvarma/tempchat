from flask import Flask, render_template, request, session, jsonify
from flask_socketio import SocketIO, emit, join_room, leave_room
import random
import string
from datetime import datetime

app = Flask(__name__)
app.config['SECRET_KEY'] = 'your-secret-key-here'
socketio = SocketIO(app, cors_allowed_origins="*")

# In-memory storage (temporary)
rooms = {}
users = {}

def generate_room_code(length=6):
    """Generate a random room code"""
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))

@app.route('/')
def index():
    """Serve the main chat interface"""
    return render_template('index.html')

@app.route('/create_room')
def create_room():
    """Create a new chat room and return the code"""
    room_code = generate_room_code()
    rooms[room_code] = {
        'users': [],
        'messages': [],
        'created_at': datetime.now().isoformat()
    }
    return jsonify({'room_code': room_code})

@socketio.on('join')
def on_join(data):
    """Handle user joining a room"""
    room_code = data['room_code']
    username = data['username']
    
    if room_code not in rooms:
        emit('error', {'message': 'Room does not exist'})
        return
    
    # Add user to room
    join_room(room_code)
    rooms[room_code]['users'].append({
        'sid': request.sid,
        'username': username
    })
    
    # Store user info
    users[request.sid] = {
        'room_code': room_code,
        'username': username
    }
    
    # Notify others in the room
    emit('user_joined', {
        'username': username,
        'timestamp': datetime.now().isoformat(),
        'users': [user['username'] for user in rooms[room_code]['users']]
    }, room=room_code)
    
    # Send chat history to the new user
    emit('message_history', {
        'messages': rooms[room_code]['messages']
    })

@socketio.on('send_message')
def handle_message(data):
    """Handle incoming messages"""
    room_code = users[request.sid]['room_code']
    username = users[request.sid]['username']
    
    message_data = {
        'username': username,
        'message': data['message'],
        'timestamp': datetime.now().isoformat()
    }
    
    # Store message (temporarily)
    rooms[room_code]['messages'].append(message_data)
    
    # Broadcast to room
    emit('receive_message', message_data, room=room_code)

@socketio.on('disconnect')
def on_disconnect():
    """Handle user disconnection"""
    if request.sid in users:
        room_code = users[request.sid]['room_code']
        username = users[request.sid]['username']
        
        # Remove user from room
        if room_code in rooms:
            rooms[room_code]['users'] = [
                user for user in rooms[room_code]['users'] 
                if user['sid'] != request.sid
            ]
            
            # Notify others
            emit('user_left', {
                'username': username,
                'timestamp': datetime.now().isoformat(),
                'users': [user['username'] for user in rooms[room_code]['users']]
            }, room=room_code)
            
            # Clean up empty rooms after a while
            if len(rooms[room_code]['users']) == 0:
                # We'll let the room persist for a while in case users reconnect
                pass
        
        # Remove user from users dict
        del users[request.sid]

if __name__ == '__main__':
    socketio.run(app, debug=True)