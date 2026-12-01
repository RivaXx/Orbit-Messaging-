package com.orbit.messenger

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class OrbitMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) { OrbitPush.tokenChanged(this, token) }
    override fun onMessageReceived(message: RemoteMessage) {
        runCatching { OrbitPush.receive(this, message.data) }
    }
}
