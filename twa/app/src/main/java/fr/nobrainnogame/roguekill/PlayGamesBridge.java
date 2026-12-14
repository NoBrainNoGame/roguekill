package fr.nobrainnogame.roguekill;

import android.app.Activity;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;

import androidx.annotation.Nullable;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsService;
import androidx.browser.customtabs.CustomTabsSession;

import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

/**
 * Bridges the web game and Google Play Games Services through the TWA postMessage channel.
 * Web -> app: {"t":"hello"}, {"t":"unlock","ids":[...]}, {"t":"show"}, {"t":"signin"}.
 * App -> web: {"t":"state","available":bool,"auth":bool}.
 */
public class PlayGamesBridge extends CustomTabsCallback {
    private static final String TAG = "RKPlayGames";
    private static final String PLACEHOLDER_APP_ID = "000000000000";
    private static PlayGamesBridge active;

    private final Activity activity;
    private final Uri origin;
    private CustomTabsSession session;
    private boolean channelReady;
    private boolean authenticated;
    private boolean heard;
    private int retries;
    private boolean validated;
    private int validations;
    private final android.os.Handler handler = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Set<String> unlockedHere = new HashSet<>();

    public PlayGamesBridge(Activity activity, Uri origin) {
        this.activity = activity;
        this.origin = origin;
        active = this;
    }

    public static void notifyAuth(boolean auth) {
        PlayGamesBridge b = active;
        if (b == null) return;
        b.authenticated = auth;
        b.send(b.state());
    }

    public static boolean isConfigured(Context ctx) {
        int id = ctx.getResources().getIdentifier("game_services_project_id", "string", ctx.getPackageName());
        return id != 0 && !PLACEHOLDER_APP_ID.equals(ctx.getString(id));
    }

    public static void init(Context ctx) {
        if (isConfigured(ctx)) PlayGamesSdk.initialize(ctx);
    }

    public void attach(@Nullable CustomTabsSession s) {
        if (s == null || s == session) return;
        session = s;
        validated = false;
        validations = 0;
        validate();
    }

    public void onWarmedUp() {
        if (!validated) validate();
    }

    private void validate() {
        if (session != null) session.validateRelationship(CustomTabsService.RELATION_USE_AS_ORIGIN, origin, null);
    }

    private void requestChannel() {
        if (session == null || !validated) return;
        channelReady = false;
        if (!session.requestPostMessageChannel(origin, origin, new Bundle())) Log.w(TAG, "channel request refused");
    }

    @Override
    public void onRelationshipValidationResult(int relation, Uri requestedOrigin, boolean result, @Nullable Bundle extras) {
        if (relation != CustomTabsService.RELATION_USE_AS_ORIGIN) return;
        // Chrome re-validates on every channel request: only a first success opens one, or it loops.
        boolean first = result && !validated;
        validated = result;
        if (first) requestChannel();
        if (!result) {
            Log.w(TAG, "use_as_origin not validated for " + requestedOrigin);
            if (validations++ < 10) handler.postDelayed(this::validate, 15000);
        }
    }

    @Override
    public void onNavigationEvent(int navigationEvent, @Nullable Bundle extras) {
        if (navigationEvent == NAVIGATION_FINISHED) requestChannel();
    }

    @Override
    public void onMessageChannelReady(@Nullable Bundle extras) {
        channelReady = true;
        send(state());
        // The page may not listen yet when the port arrives: re-offer it until it says hello.
        handler.postDelayed(() -> {
            if (!heard && retries++ < 5) requestChannel();
        }, 3000);
    }

    @Override
    public void onPostMessage(String message, @Nullable Bundle extras) {
        heard = true;
        activity.runOnUiThread(() -> handle(message));
    }

    private void handle(String message) {
        try {
            JSONObject m = new JSONObject(message);
            String t = m.optString("t");
            if (!isConfigured(activity)) {
                send(state());
                return;
            }
            switch (t) {
                case "hello":
                    refreshAuth(false);
                    break;
                case "signin":
                    refreshAuth(true);
                    break;
                case "unlock":
                    JSONArray ids = m.optJSONArray("ids");
                    if (ids != null) for (int i = 0; i < ids.length(); i++) unlock(ids.optString(i));
                    break;
                case "show":
                    PlayGames.getAchievementsClient(activity).getAchievementsIntent()
                            .addOnSuccessListener(intent -> activity.startActivityForResult(intent, 9001));
                    break;
                default:
                    break;
            }
        } catch (Exception e) {
            Log.w(TAG, "bad message", e);
        }
    }

    private void refreshAuth(boolean interactive) {
        if (interactive) {
            PlayGames.getGamesSignInClient(activity).signIn().addOnCompleteListener(task -> {
                authenticated = task.isSuccessful() && task.getResult().isAuthenticated();
                send(state());
            });
        } else {
            PlayGames.getGamesSignInClient(activity).isAuthenticated().addOnCompleteListener(task -> {
                authenticated = task.isSuccessful() && task.getResult().isAuthenticated();
                send(state());
            });
        }
    }

    private void unlock(String gameId) {
        if (!authenticated || gameId.isEmpty() || unlockedHere.contains(gameId)) return;
        String name = "ach_" + gameId.replaceAll("[^A-Za-z0-9]", "_");
        int res = activity.getResources().getIdentifier(name, "string", activity.getPackageName());
        if (res == 0 || "TODO".equals(activity.getString(res))) return;
        unlockedHere.add(gameId);
        PlayGames.getAchievementsClient(activity).unlock(activity.getString(res));
    }

    private String state() {
        try {
            return new JSONObject()
                    .put("t", "state")
                    .put("available", isConfigured(activity))
                    .put("auth", authenticated)
                    .toString();
        } catch (Exception e) {
            return "{\"t\":\"state\"}";
        }
    }

    private void send(String msg) {
        if (session == null || !channelReady) return;
        int r = session.postMessage(msg, null);
        if (r != CustomTabsService.RESULT_SUCCESS) Log.w(TAG, "postMessage failed: " + r);
    }
}
