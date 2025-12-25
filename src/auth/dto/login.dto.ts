import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
    @ApiProperty({ example: 'jdoe', description: 'LDAP Username' })
    @IsString()
    @IsNotEmpty()
    username: string;

    @ApiProperty({ example: 'password123', description: 'LDAP Password' })
    @IsString()
    @IsNotEmpty()
    password: string;
}
