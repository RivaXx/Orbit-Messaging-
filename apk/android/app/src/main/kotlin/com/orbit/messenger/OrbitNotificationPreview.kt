package com.orbit.messenger

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.spec.PKCS8EncodedKeySpec
import java.security.spec.MGF1ParameterSpec
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.OAEPParameterSpec
import javax.crypto.spec.PSource
import javax.crypto.spec.SecretKeySpec

/** Notification-only RSA identity. Its private bytes are sealed by Android Keystore,
 * never returned to the page or server. No chat identity/PIN is used for previews. */
internal object OrbitNotificationPreview {
    private fun encode(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)
    private fun decode(text: String) = Base64.decode(text, Base64.NO_WRAP)
    private fun prefs(c: Context) = c.getSharedPreferences("orbit-preview-keys", Context.MODE_PRIVATE)
    private fun subject(account: String, binding: String) = MessageDigest.getInstance("SHA-256")
        .digest("$account|$binding".toByteArray()).joinToString(""){"%02x".format(it)}
    private fun wrapKey(): SecretKey {
        val store=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
        (store.getKey("orbit-notification-wrap-v1",null) as? SecretKey)?.let{return it}
        return KeyGenerator.getInstance("AES","AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder("orbit-notification-wrap-v1",KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
            generateKey()
        }
    }
    @Synchronized fun publicKey(c: Context, account: String, binding: String): String {
        val p=prefs(c);val id=subject(account,binding)
        p.getString("public-$id",null)?.let{return it}
        val pair=KeyPairGenerator.getInstance("RSA").apply{initialize(2048)}.generateKeyPair()
        val privateBytes=pair.private.encoded
        try {
            val cipher=Cipher.getInstance("AES/GCM/NoPadding").apply{init(Cipher.ENCRYPT_MODE,wrapKey());updateAAD(id.toByteArray())}
            val sealed=encode(cipher.iv)+"."+encode(cipher.doFinal(privateBytes));val public=encode(pair.public.encoded)
            check(p.edit().clear().putString("public-$id",public).putString("private-$id",sealed).commit())
            return public
        } finally {privateBytes.fill(0)}
    }
    fun clear(c: Context) { prefs(c).edit().clear().commit() }
    fun open(c: Context, account: String, installation: String, binding: String, message: String, room: String, raw: String): JSONObject? = runCatching {
        require(raw.length in 100..3800)
        val box=JSONObject(raw)
        require(box.getInt("v")==1&&box.getString("u")==account&&box.getString("i")==installation&&box.getString("b")==binding)
        val id=subject(account,binding);val sealed=prefs(c).getString("private-$id",null)?.split('.',limit=2)?:return null
        val unwrap=Cipher.getInstance("AES/GCM/NoPadding").apply{init(Cipher.DECRYPT_MODE,wrapKey(),GCMParameterSpec(128,decode(sealed[0])));updateAAD(id.toByteArray())}
        val privateBytes=unwrap.doFinal(decode(sealed[1]))
        val secret=try {
            val key=KeyFactory.getInstance("RSA").generatePrivate(PKCS8EncodedKeySpec(privateBytes))
            Cipher.getInstance("RSA/ECB/OAEPPadding").run {
                init(Cipher.DECRYPT_MODE,key,OAEPParameterSpec("SHA-256","MGF1",MGF1ParameterSpec.SHA256,PSource.PSpecified.DEFAULT));doFinal(decode(box.getString("k")))
            }
        } finally {privateBytes.fill(0)}
        try {
            require(secret.size==32)
            val iv=decode(box.getString("n"));require(iv.size==12)
            val cipher=Cipher.getInstance("AES/GCM/NoPadding").apply {
                init(Cipher.DECRYPT_MODE,SecretKeySpec(secret,"AES"),GCMParameterSpec(128,iv))
                updateAAD("orbit-notification-v1|$message|$room|$account|$installation|$binding".toByteArray())
            }
            val bytes=cipher.doFinal(decode(box.getString("c")))
            try { require(bytes.size<=2200);JSONObject(String(bytes,Charsets.UTF_8)) } finally {bytes.fill(0)}
        } finally {secret.fill(0)}
    }.getOrNull()
}
