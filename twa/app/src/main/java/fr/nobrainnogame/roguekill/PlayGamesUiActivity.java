package fr.nobrainnogame.roguekill;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;

import com.google.android.gms.games.PlayGames;

/**
 * Transparent foreground bridge activity launched via intent:// from a user tap in the TWA.
 * Android 14+ blocks background activity starts from the TWA's app process while Chrome is in front,
 * so Chrome launches this activity in the foreground to display Play Games UI (achievements / sign-in).
 */
public class PlayGamesUiActivity extends Activity {
    private static final String TAG = "RKPlayGames";
    private static final int RC_ACHIEVEMENTS = 9001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (!PlayGamesBridge.isConfigured(this)) {
            finish();
            return;
        }
        Uri data = getIntent() != null ? getIntent().getData() : null;
        String path = data != null && data.getPath() != null ? data.getPath() : "/achievements";
        if ("/signin".equals(path)) {
            PlayGames.getGamesSignInClient(this).signIn().addOnCompleteListener(task -> {
                PlayGamesBridge.notifyAuth(task.isSuccessful() && task.getResult().isAuthenticated());
                finish();
            });
            return;
        }
        PlayGames.getAchievementsClient(this).getAchievementsIntent()
                .addOnSuccessListener(intent -> {
                    try {
                        startActivityForResult(intent, RC_ACHIEVEMENTS);
                    } catch (Exception e) {
                        Log.w(TAG, "achievements launch failed", e);
                        finish();
                    }
                })
                .addOnFailureListener(e -> {
                    Log.w(TAG, "achievements intent failed", e);
                    finish();
                });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        finish();
    }
}
