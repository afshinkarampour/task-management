import { IsNotEmpty, IsString, IsEmail, MinLength } from 'class-validator';

export class CreatUserDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEmail()
  email!: string;

  @MinLength(6)
  password!: string;
}
