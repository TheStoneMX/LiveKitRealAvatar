"""
LiveKit Real Avatar Application - Python Flask Server

This server provides:
- Web interface for the LiveKit Real Avatar application
- Token generation endpoint for secure LiveKit connections
- Static file serving for HTML, CSS, and JavaScript
"""

from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
import os
from datetime import datetime, timedelta
from livekit import api
import secrets

app = Flask(__name__,
            static_folder='static',
            template_folder='templates')
CORS(app)

# Configuration - Load from environment variables
LIVEKIT_API_KEY = os.environ.get('LIVEKIT_API_KEY', 'devkey')
LIVEKIT_API_SECRET = os.environ.get('LIVEKIT_API_SECRET', 'secret')
LIVEKIT_URL = os.environ.get('LIVEKIT_URL', 'ws://localhost:7880')

@app.route('/')
def index():
    """Serve the main application page"""
    return render_template('index.html')

@app.route('/api/token', methods=['POST'])
def generate_token():
    """
    Generate a LiveKit access token for a user

    Request Body:
    {
        "room_name": "string",
        "participant_name": "string"
    }

    Returns:
    {
        "token": "jwt_token",
        "url": "livekit_server_url"
    }
    """
    try:
        data = request.get_json()
        room_name = data.get('room_name')
        participant_name = data.get('participant_name')

        if not room_name or not participant_name:
            return jsonify({
                'error': 'room_name and participant_name are required'
            }), 400

        # Generate unique identity
        identity = f"{participant_name}_{secrets.token_hex(4)}"

        # Create access token
        token = api.AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET) \
            .with_identity(identity) \
            .with_name(participant_name) \
            .with_grants(api.VideoGrants(
                room_join=True,
                room=room_name,
                can_publish=True,
                can_subscribe=True,
                can_publish_data=True
            ))

        jwt_token = token.to_jwt()

        return jsonify({
            'token': jwt_token,
            'url': LIVEKIT_URL,
            'identity': identity
        })

    except Exception as e:
        app.logger.error(f"Error generating token: {str(e)}")
        return jsonify({
            'error': f'Failed to generate token: {str(e)}'
        }), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.utcnow().isoformat(),
        'livekit_url': LIVEKIT_URL
    })

@app.route('/api/config', methods=['GET'])
def get_config():
    """Get client configuration"""
    return jsonify({
        'livekit_url': LIVEKIT_URL,
        'requires_token': True
    })

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('DEBUG', 'False').lower() == 'true'

    print(f"""
    ╔══════════════════════════════════════════════════════════╗
    ║  LiveKit Real Avatar Application                         ║
    ║                                                          ║
    ║  Server running on: http://localhost:{port}              ║
    ║  LiveKit URL: {LIVEKIT_URL.ljust(38)} ║
    ║                                                          ║
    ║  Press Ctrl+C to stop                                    ║
    ╚══════════════════════════════════════════════════════════╝
    """)

    app.run(host='0.0.0.0', port=port, debug=debug)
