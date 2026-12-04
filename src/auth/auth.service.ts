import { Injectable, UnauthorizedException } from '@nestjs/common';
import { RegisterDto } from 'src/dto/register.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { LoginDto } from 'src/dto/login.dto';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private hashRefreshToken(refreshToken: string): string {
    return createHash('sha256').update(refreshToken).digest('hex');
  }

  private compareRefreshToken(
    refreshToken: string,
    storedHash: string,
  ): boolean {
    const tokenHash = this.hashRefreshToken(refreshToken);

    return tokenHash === storedHash;
  }

  async register(registerDto: RegisterDto) {
    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    return this.prisma.user.create({
      data: {
        name: registerDto.name,
        email: registerDto.email,
        password: hashedPassword,
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });
  }

  async login(loginDto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: loginDto.email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const familyId = randomUUID();
    const jti = randomUUID();

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      jti,
      familyId,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: '7d',
    });

    const refreshTokenHash = this.hashRefreshToken(refreshToken);

    await this.prisma.refreshSession.create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        familyId: familyId,
      },
    });

    return {
      access_token: accessToken,
      refreshToken: refreshToken,
    };
  }

  async refresh(refreshToken: string) {
    let payload: {
      sub: number;
      email: string;
      familyId: string;
    };

    try {
      payload = await this.jwtService.verifyAsync<{
        sub: number;
        email: string;
        familyId: string;
      }>(refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid Token');
    }

    const session = await this.prisma.refreshSession.findFirst({
      where: {
        userId: payload.sub,
        familyId: payload.familyId,
        revokedAt: null,
      },
    });

    if (session === null) throw new UnauthorizedException('Invalid Token');

    const isValid = this.compareRefreshToken(refreshToken, session.tokenHash);

    if (!isValid) {
      await this.prisma.refreshSession.updateMany({
        where: {
          userId: payload.sub,
          familyId: payload.familyId,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Invalid Token');
    }

    const accessTokenPayload = {
      sub: payload.sub,
      email: payload.email,
    };

    const accessToken = await this.jwtService.signAsync(accessTokenPayload);

    const refreshTokenPayload = {
      sub: payload.sub,
      email: payload.email,
      jti: randomUUID(),
      familyId: payload.familyId,
    };

    const newRefreshToken = await this.jwtService.signAsync(
      refreshTokenPayload,
      {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: '7d',
      },
    );

    const newRefreshTokenHash = this.hashRefreshToken(newRefreshToken);

    await this.prisma.refreshSession.update({
      where: { id: session.id },
      data: { tokenHash: newRefreshTokenHash },
    });

    return {
      access_token: accessToken,
      refresh_token: newRefreshToken,
    };
  }

  async logout(refreshToken: string | undefined) {
    if (!refreshToken)
      return {
        message: 'Logged out successfully',
      };
    const refreshTokenHash = this.hashRefreshToken(refreshToken);

    const session = await this.prisma.refreshSession.findFirst({
      where: { tokenHash: refreshTokenHash, revokedAt: null },
    });

    if (!session) throw new UnauthorizedException('Invalid Token');

    await this.prisma.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    return {
      message: 'Logged out successfully',
    };
  }
}
