/*
 * Copyright 2020 Google Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
package fr.nobrainnogame.roguekill;

import android.content.ComponentName;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

import androidx.annotation.NonNull;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntent;

import com.google.androidbrowserhelper.trusted.TwaLauncher;

import java.lang.reflect.Field;



public class LauncherActivity
        extends com.google.androidbrowserhelper.trusted.LauncherActivity {
    private PlayGamesBridge bridge;
    private CustomTabsServiceConnection warmupConn;

    private PlayGamesBridge bridge() {
        if (bridge == null) {
            Uri url = Uri.parse(getString(R.string.launchUrl));
            bridge = new PlayGamesBridge(this, Uri.parse(url.getScheme() + "://" + url.getHost()));
        }
        return bridge;
    }

    @Override
    protected CustomTabsCallback getCustomTabsCallback() {
        return bridge();
    }

    @Override
    protected TwaLauncher createTwaLauncher() {
        return new TwaLauncher(this) {
            @Override
            protected TrustedWebActivityIntent onPrepareIntent(TrustedWebActivityIntent intent) {
                try {
                    // TwaLauncher skips client.warmup(0) on modern Chrome, which makes
                    // validateRelationship(RELATION_USE_AS_ORIGIN) fail immediately.
                    String pkg = getProviderPackage();
                    if (pkg != null && warmupConn == null) {
                        warmupConn = new CustomTabsServiceConnection() {
                            @Override
                            public void onCustomTabsServiceConnected(@NonNull ComponentName name, @NonNull CustomTabsClient client) {
                                client.warmup(0);
                                bridge().onWarmedUp();
                                try {
                                    getApplicationContext().unbindService(this);
                                } catch (Exception ignored) {}
                            }

                            @Override
                            public void onServiceDisconnected(ComponentName name) {}
                        };
                        CustomTabsClient.bindCustomTabsService(getApplicationContext(), pkg, warmupConn);
                    }
                    // Look the field up by type: R8 renames it in release builds.
                    for (Field f : TwaLauncher.class.getDeclaredFields()) {
                        if (f.getType() != CustomTabsSession.class) continue;
                        f.setAccessible(true);
                        bridge().attach((CustomTabsSession) f.get(this));
                    }
                } catch (Exception e) {
                    android.util.Log.w("RKPlayGames", "no session", e);
                }
                return super.onPrepareIntent(intent);
            }
        };
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Setting an orientation crashes the app due to the transparent background on Android 8.0
        // Oreo and below. We only set the orientation on Oreo and above. This only affects the
        // splash screen and Chrome will still respect the orientation.
        // See https://github.com/GoogleChromeLabs/bubblewrap/issues/496 for details.
        if (Build.VERSION.SDK_INT > Build.VERSION_CODES.O) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT);
        } else {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        }
    }

    @Override
    protected Uri getLaunchingUrl() {
        // Get the original launch Url.
        Uri uri = super.getLaunchingUrl();

        

        return uri;
    }
}
