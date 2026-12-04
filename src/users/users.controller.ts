import { Body, Controller, Get, Post } from '@nestjs/common';
import { UsersService } from './users.service';
import { CreatUserDto } from 'src/dto/create-user.dto';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { Role } from 'generated/prisma/enums';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  getAllUsers() {
    return this.usersService.getAllUsers();
  }

  @Post()
  createUser(@Body() createUserDto: CreatUserDto) {
    return this.usersService.createUser(createUserDto);
  }

  @Roles(Role.ADMIN)
  @Get('admin')
  getAdmins() {
    return this.usersService.getAdmins();
  }
}
