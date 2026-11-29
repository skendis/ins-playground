import {
  BackstageIdentityResponse,
  BackstageUserIdentity,
  DiscoveryApi,
  IdentityApi,
  ProfileInfo,
} from '@backstage/core-plugin-api';
import { ResponseError } from '@backstage/errors';

type Session = {
  backstageIdentity: BackstageIdentityResponse;
  profile: ProfileInfo;
};

async function fetchSession(
  discoveryApi: DiscoveryApi,
  init?: RequestInit,
  providerId: string = 'ins-password',
): Promise<Session> {
  const baseUrl = await discoveryApi.getBaseUrl('auth');
  const response = await fetch(`${baseUrl}/${providerId}/refresh`, {
    method: init?.method ?? 'GET',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      'X-Requested-With': 'XMLHttpRequest',
    },
    credentials: 'include',
    body: init?.body,
  });
  if (!response.ok) {
    throw await ResponseError.fromResponse(response);
  }
  const data = await response.json();
  if (!data.backstageIdentity?.token) {
    throw new Error('Invalid response from auth backend');
  }
  return { backstageIdentity: data.backstageIdentity, profile: data.profile };
}

/**
 * IdentityApi backed by the ins-password auth provider. Sessions resume from
 * the httpOnly session cookie issued by the backend; credentials are only
 * ever sent to the auth backend itself.
 */
export class InsPasswordIdentity implements IdentityApi {
  private constructor(
    private readonly options: { discoveryApi: DiscoveryApi },
    private session: Session,
  ) {}

  /** Resume an existing session from the session cookie, if any. */
  static async tryRestore(
    discoveryApi: DiscoveryApi,
  ): Promise<InsPasswordIdentity | undefined> {
    try {
      const session = await fetchSession(discoveryApi);
      return new InsPasswordIdentity({ discoveryApi }, session);
    } catch {
      return undefined;
    }
  }

  /** Sign in with username and password. */
  static async signInWithPassword(
    discoveryApi: DiscoveryApi,
    username: string,
    password: string,
  ): Promise<InsPasswordIdentity> {
    const session = await fetchSession(discoveryApi, {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    return new InsPasswordIdentity({ discoveryApi }, session);
  }

  /**
   * Sign in as guest. Only works when the guest provider is enabled, which is
   * local development; in production it is refused and this returns undefined.
   */
  static async signInAsGuest(
    discoveryApi: DiscoveryApi,
  ): Promise<InsPasswordIdentity | undefined> {
    try {
      const session = await fetchSession(discoveryApi, undefined, 'guest');
      return new InsPasswordIdentity({ discoveryApi }, session);
    } catch {
      return undefined;
    }
  }

  private isExpired(): boolean {
    const { expiresAt } = this.session.backstageIdentity;
    if (!expiresAt) {
      return false;
    }
    return new Date(expiresAt).getTime() - Date.now() < 30_000;
  }

  private async freshSession(): Promise<Session> {
    if (this.isExpired()) {
      this.session = await fetchSession(this.options.discoveryApi);
    }
    return this.session;
  }

  async getProfileInfo(): Promise<ProfileInfo> {
    const session = await this.freshSession();
    return session.profile;
  }

  async getBackstageIdentity(): Promise<BackstageUserIdentity> {
    const session = await this.freshSession();
    return session.backstageIdentity.identity;
  }

  async getCredentials(): Promise<{ token?: string }> {
    const session = await this.freshSession();
    return { token: session.backstageIdentity.token };
  }

  async signOut(): Promise<void> {
    const baseUrl = await this.options.discoveryApi.getBaseUrl('auth');
    await Promise.allSettled(
      ['ins-password', 'guest'].map(providerId =>
        fetch(`${baseUrl}/${providerId}/logout`, {
          method: 'POST',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
          credentials: 'include',
        }),
      ),
    );
  }
}
