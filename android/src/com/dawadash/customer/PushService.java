package com.dawadash.customer;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import org.json.JSONObject;
import java.util.Map;

/** Receives Firebase pushes and new push tokens. */
public class PushService extends FirebaseMessagingService {
    @Override
    public void onNewToken(String token) {
        Push.saveToken(this, token);
        Push.Listener l = Push.listener;
        if (l != null) l.onToken(token);
    }

    /** Called for every push while the app is in front (and for data-only pushes in the background). */
    @Override
    public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        RemoteMessage.Notification n = message.getNotification();
        String title = n != null && n.getTitle() != null ? n.getTitle() : data.get("title");
        String body = n != null && n.getBody() != null ? n.getBody() : data.get("body");
        if (title != null || body != null) {
            Push.show(this, title != null ? title : "DawaDash", body != null ? body : "", data);
        }
        Push.Listener l = Push.listener;
        if (l != null) l.onMessage(new JSONObject(data));
    }
}
