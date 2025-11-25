"""
LiveKit Real Avatar Application - Python Flask Server
======================================================

This Flask application serves as the backend for a real-time video communication
application using LiveKit. It provides secure token generation and serves the
web interface.

WHAT THIS APPLICATION DOES:
---------------------------
1. Serves a web interface where users can join video rooms
2. Generates secure JWT tokens for LiveKit authentication
3. Provides API endpoints for health checks and configuration
4. Manages LiveKit server connection details

HOW IT WORKS:
-------------
1. User opens the web interface (served by Flask)
2. User enters room name and their name
3. Frontend requests a token from /api/token endpoint
4. Backend generates a secure JWT token with LiveKit SDK
5. Frontend uses this token to connect to LiveKit server
6. User can now video chat with other participants in the room

SECURITY:
---------
- API keys/secrets are stored server-side only (never exposed to frontend)
- Tokens are generated with specific permissions (join room, publish, subscribe)
- Each user gets a unique identity to prevent conflicts
- CORS is enabled for cross-origin requests

ENVIRONMENT VARIABLES:
---------------------
- LIVEKIT_URL: WebSocket URL of your LiveKit server (e.g., ws://localhost:7880)
- LIVEKIT_API_KEY: API key from your LiveKit server
- LIVEKIT_API_SECRET: API secret from your LiveKit server
- PORT: Port to run Flask server on (default: 5000)
- DEBUG: Enable debug mode (default: False)

DEPENDENCIES:
-------------
- Flask: Web framework for serving pages and API
- flask-cors: Enable CORS for frontend requests
- livekit: Official LiveKit SDK for token generation
- python-dotenv: Load environment variables from .env file

AUTHOR: Your Name
LICENSE: MIT
"""

# ==============================================================================
# IMPORTS
# ==============================================================================

from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
import os
from datetime import datetime, timedelta
from livekit import api
import secrets

# ==============================================================================
# APPLICATION SETUP
# ==============================================================================

# Initialize Flask application
# - static_folder: Directory for CSS, JS, images
# - template_folder: Directory for HTML templates
app = Flask(__name__,
            static_folder='static',
            template_folder='templates')

# Enable CORS (Cross-Origin Resource Sharing)
# This allows the frontend to make API requests from different origins
CORS(app)

# ==============================================================================
# CONFIGURATION
# ==============================================================================

# Load configuration from environment variables
# These are set in .env file or system environment

# LIVEKIT_API_KEY: Identifies your LiveKit application
# Default 'devkey' works with LiveKit server in dev mode
LIVEKIT_API_KEY = os.environ.get('LIVEKIT_API_KEY', 'devkey')

# LIVEKIT_API_SECRET: Secret key for signing JWT tokens
# Default 'secret' works with LiveKit server in dev mode
LIVEKIT_API_SECRET = os.environ.get('LIVEKIT_API_SECRET', 'secret')

# LIVEKIT_URL: WebSocket URL where LiveKit server is running
# - For local development: ws://localhost:7880
# - For production/cloud: wss://your-project.livekit.cloud
LIVEKIT_URL = os.environ.get('LIVEKIT_URL', 'ws://localhost:7880')

# ==============================================================================
# WEB ROUTES
# ==============================================================================

@app.route('/')
def index():
    """
    Serve the main application page

    This is the entry point of the application. When users visit the root URL,
    they get the HTML interface where they can:
    - Enter their name
    - Enter a room name
    - Click connect to join the video room

    Returns:
        Rendered HTML template (templates/index.html)
    """
    return render_template('index.html')

# ==============================================================================
# API ENDPOINTS
# ==============================================================================

@app.route('/api/token', methods=['POST'])
def generate_token():
    """
    Generate a LiveKit access token for a participant

    THIS IS THE CORE SECURITY FUNCTION
    ----------------------------------
    When a user wants to join a room, the frontend calls this endpoint.
    This function creates a JWT (JSON Web Token) that:
    - Authenticates the user with LiveKit server
    - Grants permissions (join room, publish video/audio, subscribe to others)
    - Has a unique identity to identify the user
    - Is signed with the API secret so it can't be forged

    FLOW:
    -----
    1. Frontend sends POST request with room_name and participant_name
    2. Backend validates the request data
    3. Backend generates a unique identity (name + random string)
    4. Backend creates an access token with LiveKit SDK
    5. Token includes permissions (what user can do in the room)
    6. Token is signed with API secret
    7. Backend returns token and server URL to frontend
    8. Frontend uses token to connect to LiveKit server

    Request Body (JSON):
    {
        "room_name": "my-room",           # Name of the room to join
        "participant_name": "John Doe"    # Display name for this user
    }

    Response (JSON):
    {
        "token": "eyJhbGc...",            # JWT token for authentication
        "url": "ws://localhost:7880",     # LiveKit server URL
        "identity": "John Doe_a1b2c3d4"   # Unique identity assigned
    }

    Error Response (JSON):
    {
        "error": "Error message here"
    }

    Returns:
        JSON response with token and URL, or error message
        HTTP 200: Success
        HTTP 400: Bad request (missing fields)
        HTTP 500: Server error (token generation failed)
    """
    try:
        # Step 1: Get JSON data from request body
        data = request.get_json()
        room_name = data.get('room_name')
        participant_name = data.get('participant_name')

        # Step 2: Validate required fields
        if not room_name or not participant_name:
            return jsonify({
                'error': 'room_name and participant_name are required'
            }), 400

        # Step 3: Generate unique identity for this user
        # Format: "ParticipantName_RandomHex"
        # The random hex ensures multiple people with same name can join
        # Example: "John_a1b2c3d4", "John_f5e6d7c8"
        identity = f"{participant_name}_{secrets.token_hex(4)}"

        # Step 4: Create LiveKit access token
        # This is a JWT that proves the user is authorized to join
        token = api.AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET) \
            .with_identity(identity) \
            .with_name(participant_name) \
            .with_grants(api.VideoGrants(
                room_join=True,          # Allow joining the room
                room=room_name,          # Specific room this token is for
                can_publish=True,        # Allow publishing video/audio
                can_subscribe=True,      # Allow receiving others' video/audio
                can_publish_data=True    # Allow sending data messages
            ))

        # Step 5: Convert token object to JWT string
        # This creates the actual signed token that can be sent to client
        jwt_token = token.to_jwt()

        # Step 6: Return token and connection info to client
        return jsonify({
            'token': jwt_token,        # JWT for authentication
            'url': LIVEKIT_URL,        # Where to connect
            'identity': identity       # User's unique ID
        })

    except Exception as e:
        # Log error for debugging
        app.logger.error(f"Error generating token: {str(e)}")

        # Return error response
        return jsonify({
            'error': f'Failed to generate token: {str(e)}'
        }), 500


@app.route('/api/health', methods=['GET'])
def health_check():
    """
    Health check endpoint

    This endpoint is used to verify the server is running properly.
    Useful for:
    - Monitoring systems
    - Load balancers
    - Debugging connection issues

    Returns:
        JSON with server status and configuration
        Always returns HTTP 200 if server is running

    Example Response:
    {
        "status": "healthy",
        "timestamp": "2025-01-15T10:30:00.123456",
        "livekit_url": "ws://localhost:7880"
    }
    """
    return jsonify({
        'status': 'healthy',                      # Server status
        'timestamp': datetime.utcnow().isoformat(),  # Current server time
        'livekit_url': LIVEKIT_URL                # LiveKit server being used
    })


@app.route('/api/config', methods=['GET'])
def get_config():
    """
    Get client configuration

    This endpoint provides configuration information to the frontend.
    The frontend can call this to discover:
    - Where the LiveKit server is located
    - Whether tokens are required

    This is useful if you want the frontend to adapt to different
    server configurations without hardcoding values.

    Returns:
        JSON with configuration settings

    Example Response:
    {
        "livekit_url": "ws://localhost:7880",
        "requires_token": true
    }
    """
    return jsonify({
        'livekit_url': LIVEKIT_URL,     # LiveKit server URL
        'requires_token': True          # Indicates tokens are mandatory
    })

# ==============================================================================
# APPLICATION ENTRY POINT
# ==============================================================================

if __name__ == '__main__':
    """
    Start the Flask development server

    This block runs when you execute: python app.py
    It starts a web server that listens for HTTP requests.

    IMPORTANT: This is the development server
    For production, use a production WSGI server like Gunicorn:
        gunicorn -w 4 -b 0.0.0.0:5000 app:app
    """

    # Get port from environment variable, default to 5000
    port = int(os.environ.get('PORT', 5000))

    # Get debug mode setting (enable detailed error pages and auto-reload)
    debug = os.environ.get('DEBUG', 'False').lower() == 'true'

    # Print startup banner with connection information
    print(f"""
    ╔══════════════════════════════════════════════════════════╗
    ║  LiveKit Real Avatar Application                         ║
    ║                                                          ║
    ║  Server running on: http://localhost:{port}              ║
    ║  LiveKit URL: {LIVEKIT_URL.ljust(38)} ║
    ║                                                          ║
    ║  Open http://localhost:{port} in your browser           ║
    ║  Press Ctrl+C to stop                                    ║
    ╚══════════════════════════════════════════════════════════╝
    """)

    # Start the Flask development server
    # - host='0.0.0.0' makes it accessible from other machines
    # - port: which port to listen on
    # - debug: enable debug mode if DEBUG=True in environment
    app.run(host='0.0.0.0', port=port, debug=debug)
