import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  getAdminCookieOptions,
  getAdminPublicProfile,
  getVerifiedAdminSession,
  hashPassword,
  readStoredAdminConfig,
  verifyAdminPassword,
  writeStoredAdminConfig
} from '@/utils/adminAuth';

export async function POST(request: Request) {
  try {
    const session = await getVerifiedAdminSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Please log in first.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 100) : '';
    const email = typeof body?.email === 'string' ? body.email.trim().slice(0, 150) : '';
    const avatar = typeof body?.avatar === 'string' ? body.avatar.trim().slice(0, 500) : '';
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!name) {
      return NextResponse.json({ success: false, error: 'Admin name cannot be empty.' }, { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Please provide a valid email address.' }, { status: 400 });
    }

    // Only allow safe image URLs for avatar
    let safeAvatar: string | undefined;
    if (avatar) {
      if (avatar.startsWith('https://') || avatar.startsWith('/')) {
        safeAvatar = avatar;
      } else {
        return NextResponse.json(
          { success: false, error: 'Avatar URL must start with https:// or /' },
          { status: 400 }
        );
      }
    }

    const stored = readStoredAdminConfig();
    let passwordHash = stored?.passwordHash;

    if (newPassword) {
      if (!verifyAdminPassword(currentPassword)) {
        return NextResponse.json({ success: false, error: 'Current password is incorrect.' }, { status: 403 });
      }
      if (newPassword.length < 8) {
        return NextResponse.json(
          { success: false, error: 'New password must be at least 8 characters long.' },
          { status: 400 }
        );
      }
      passwordHash = hashPassword(newPassword);
    } else if (!passwordHash) {
      const envPassword = (process.env.ADMIN_PASSWORD || '').trim();
      if (!envPassword) {
        return NextResponse.json({ success: false, error: 'Admin password not configured on server.' }, { status: 500 });
      }
      passwordHash = hashPassword(envPassword);
    }

    const saved = writeStoredAdminConfig({
      name,
      email,
      avatar: safeAvatar,
      passwordHash
    });

    if (!saved) {
      return NextResponse.json({ success: false, error: 'Failed to save admin credentials.' }, { status: 500 });
    }

    // Refresh signed cookie with updated profile info
    const { token, session: updatedSession } = createAdminSessionToken(session.role);
    const profile = getAdminPublicProfile();

    const response = NextResponse.json({
      success: true,
      user: {
        name: profile.name,
        email: profile.email,
        role: updatedSession.role,
        avatar: profile.avatar
      }
    });
    response.cookies.set(ADMIN_SESSION_COOKIE, token, getAdminCookieOptions());
    return response;
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to update admin credentials.' }, { status: 500 });
  }
}
