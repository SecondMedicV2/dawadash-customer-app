package com.dawadash.customer;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.Bundle;
import org.json.JSONObject;
import java.util.Map;

/**
 * Push notifications (Firebase Cloud Messaging). SM-ERP's every-minute job sends them on channel "orders" with
 * sound: the customer's order updates (accepted, prescription checked, packed, on the way, delivered, cancelled).
 */
final class Push {
    static final String CHANNEL_ID = "orders";
    /** Intent extra marking an Activity start that came from tapping a notification. */
    static final String EXTRA_FROM_PUSH = "dawadash_from_push";
    private static final String PREFS = "dawadash_push";
    private static final String KEY_TOKEN = "fcm_token";

    interface Listener {
        void onToken(String token);
        void onMessage(JSONObject data);
    }

    /** The open screen, if any; told about new tokens and messages that arrive while the app is in front. */
    static volatile Listener listener;

    private Push() {}

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "Orders", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Your order updates: accepted, packed, on the way, delivered");
        ch.enableVibration(true);
        ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
                new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build());
        nm.createNotificationChannel(ch);
    }

    static void saveToken(Context c, String token) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_TOKEN, token).apply();
    }

    static String token(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_TOKEN, "");
    }

    /** The notification's data (orderId, eventType, ...) from an Activity start, or null when it was not a tap. */
    static JSONObject dataFrom(Intent intent) {
        if (intent == null) return null;
        Bundle extras = intent.getExtras();
        if (extras == null || !(extras.containsKey(EXTRA_FROM_PUSH) || extras.containsKey("eventType"))) return null;
        JSONObject o = new JSONObject();
        for (String k : extras.keySet()) {
            if (k.startsWith("google.") || k.startsWith("gcm.") || "from".equals(k) || "collapse_key".equals(k) || EXTRA_FROM_PUSH.equals(k)) continue;
            Object v = extras.get(k);
            if (v instanceof String) {
                try { o.put(k, v); } catch (Exception ignored) {}
            }
        }
        return o;
    }

    /** Shows a notification ourselves; Android only does it for us while the app is in the background. */
    static void show(Context c, String title, String body, Map<String, String> data) {
        ensureChannel(c);
        Intent open = new Intent(c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra(EXTRA_FROM_PUSH, true);
        for (Map.Entry<String, String> e : data.entrySet()) open.putExtra(e.getKey(), e.getValue());
        String key = data.containsKey("notificationId") ? data.get("notificationId") : String.valueOf(System.currentTimeMillis());
        int id = key.hashCode();
        PendingIntent tap = PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        android.app.Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new android.app.Notification.Builder(c, CHANNEL_ID)
                : new android.app.Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat_dawadash)
                .setColor(0xFF0D9488)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new android.app.Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(tap);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(id, b.build());
    }
}
