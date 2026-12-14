// Sign in with Apple binds its identity token to a nonce: Apple is sent the
// SHA-256 of a random value, Firebase gets the raw value back and checks the
// token's `nonce` claim against its hash. Swapping the two makes Firebase
// refuse the token.

export class AppleNonce {
  private toHex(bytes: Uint8Array): string {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  // 32 random bytes as 64 hex characters.
  createRawNonce(): string {
    return this.toHex(crypto.getRandomValues(new Uint8Array(32)));
  }

  async sha256HexAsync(text: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return this.toHex(new Uint8Array(digest));
  }
}

