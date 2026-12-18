export { ApiError, type FieldErrors } from './api-error'
export {
  type AuthClient,
  type ChangePasswordRequest, // lore:password
  type CodeSignInRequest, // lore:email-code
  createAuthClient,
  type PhoneSignInRequest, // lore:phone-code
  type ResetPasswordRequest, // lore:email
  type Session,
  type SignInRequest, // lore:password
  type SignUpRequest, // lore:sign-up
  type SignUpResult,
  type SocialProvider, // lore:social
  sessionQuery,
  type TokenStore,
  type Tokens,
  type VerifyEmailRequest, // lore:email
} from './auth'
export { type ApiClient, createClient, type Transport } from './client'
// lore:contact
export {
  changeEmail, // lore:mail
  changePhone, // lore:sms
  requestEmailChange, // lore:mail
  requestPhoneChange, // lore:sms
} from './contact'
// lore:end-contact
export {
  type Profile,
  profileQuery,
  type UpdateProfileRequest,
  updateProfile,
} from './profile'
// lore:staff
export {
  type CreatedUser,
  type CreateUserRequest,
  createUser,
  type ManagedUser,
  type ManagedUserPage,
  type Permission,
  ROLES,
  type Role,
  resetUserPassword,
  type UpdateUserRequest,
  updateUser,
  usersQuery,
} from './users'
// lore:end-staff
