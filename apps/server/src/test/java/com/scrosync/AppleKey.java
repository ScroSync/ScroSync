package com.scrosync;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;

/** Stands in for the "Sign in with Apple" key, made fresh for each run. */
final class AppleKey {

    static final KeyPair PAIR = generate();

    private AppleKey() {}

    /** The .p8 file as Apple hands it out, in Base64. */
    static String file() {
        String edge = "-----%s PRIVATE KEY-----";
        String pem = edge.formatted("BEGIN") + "\n" + Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.UTF_8))
                .encodeToString(PAIR.getPrivate().getEncoded()) + "\n" + edge.formatted("END");
        return Base64.getEncoder().encodeToString(pem.getBytes(StandardCharsets.UTF_8));
    }

    private static KeyPair generate() {
        try {
            var generator = KeyPairGenerator.getInstance("EC");
            generator.initialize(new ECGenParameterSpec("secp256r1"));
            return generator.generateKeyPair();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
