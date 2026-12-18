import { Migration } from '@mikro-orm/migrations';

export class Migration20261005111551_add_user_staff extends Migration {

  override name = 'Migration20261005111551_add_user_staff';

  override up(): void | Promise<void> {
    this.addSql(`alter table "user" add column "roles" text[] not null default '{}', add column "must_change_password" boolean not null default false, add column "disabled_at" timestamptz null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "user" drop column "roles", drop column "must_change_password", drop column "disabled_at";`);
  }

}
