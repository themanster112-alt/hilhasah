import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Release signing and real AdMob ids live in keystore.properties (never committed).
val keyProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
// Google's public test ids: safe to click while developing.
val testAppId = "ca-app-pub-3940256099942544~3347511713"
val testRewarded = "ca-app-pub-3940256099942544/5224354917"
val testInterstitial = "ca-app-pub-3940256099942544/1033173712"

android {
    namespace = "com.hilhasah.words"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.hilhasah.words"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
        // Play Games Services project id (Play Console → Play Games Services → Configuration); empty = Google sign-in off
        val gamesId = keyProps.getProperty("gamesAppId") ?: ""
        resValue("string", "game_services_project_id", gamesId)
        buildConfigField("String", "GAMES_APP_ID", "\"$gamesId\"")
    }

    signingConfigs {
        create("release") {
            if (keyProps.getProperty("storeFile") != null) {
                storeFile = rootProject.file(keyProps.getProperty("storeFile"))
                storePassword = keyProps.getProperty("storePassword")
                keyAlias = keyProps.getProperty("keyAlias")
                keyPassword = keyProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        debug {
            manifestPlaceholders["admobAppId"] = testAppId
            buildConfigField("String", "AD_REWARDED", "\"$testRewarded\"")
            buildConfigField("String", "AD_INTERSTITIAL", "\"$testInterstitial\"")
            buildConfigField("String", "REPORT_EMAIL", "\"${keyProps.getProperty("reportEmail") ?: ""}\"")
        }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
            manifestPlaceholders["admobAppId"] = keyProps.getProperty("admobAppId") ?: testAppId
            buildConfigField("String", "AD_REWARDED", "\"${keyProps.getProperty("admobRewarded") ?: testRewarded}\"")
            buildConfigField("String", "AD_INTERSTITIAL", "\"${keyProps.getProperty("admobInterstitial") ?: testInterstitial}\"")
            // where «بلّغ عن خطأ» reports go (reportEmail in keystore.properties); empty = the share sheet
            buildConfigField("String", "REPORT_EMAIL", "\"${keyProps.getProperty("reportEmail") ?: ""}\"")
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("com.google.android.gms:play-services-ads:24.4.0")
    implementation("com.google.android.ump:user-messaging-platform:3.2.0")
    implementation("com.google.android.gms:play-services-games-v2:20.1.2")
}
