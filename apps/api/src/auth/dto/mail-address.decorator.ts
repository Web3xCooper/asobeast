import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, isEmail, ValidateBy } from 'class-validator';
import {
  domainHidesCharacter,
  localPartHidesCharacter,
} from '../../mail/address-characters';

export { domainHidesCharacter, localPartHidesCharacter };

export const HIDDEN_CHARACTER_MESSAGE =
  'email holds an invisible character. Type the address instead of pasting it';

function showsEveryCharacter(value: unknown): boolean {
  if (typeof value !== 'string' || !isEmail(value)) return true;
  const at = value.lastIndexOf('@');
  return (
    !localPartHidesCharacter(value.slice(0, at)) &&
    !domainHidesCharacter(value.slice(at + 1))
  );
}

export function IsMailAddress(): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ format: 'email' }),
    IsEmail(),
    ValidateBy({
      name: 'isMailAddress',
      validator: {
        validate: showsEveryCharacter,
        defaultMessage: () => HIDDEN_CHARACTER_MESSAGE,
      },
    }),
  );
}
