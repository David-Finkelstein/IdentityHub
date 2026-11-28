import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { assertAllowedJiraSiteUrl } from '../jira-site-url';

@ValidatorConstraint({ name: 'allowedJiraSiteUrl', async: false })
export class AllowedJiraSiteUrlConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, _args: ValidationArguments) {
    if (typeof value !== 'string') {
      return false;
    }
    try {
      assertAllowedJiraSiteUrl(value);
      return true;
    } catch {
      return false;
    }
  }

  defaultMessage() {
    return 'siteUrl must be a permitted Jira host (e.g. *.atlassian.net)';
  }
}

export function IsAllowedJiraSiteUrl(options?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options,
      constraints: [],
      validator: AllowedJiraSiteUrlConstraint,
    });
  };
}