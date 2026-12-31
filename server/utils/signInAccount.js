// The account for a verified Google identity (parents and school admins), made on the first
// sign-in. Both collections have a unique uid AND a unique email, so three cases must never
// end in "Internal server error":
//   - the same person comes back with a new Google/Firebase id (their account was deleted and
//     made again): the verified email finds their account. The stored uid stays as it is,
//     because schools point at their admin by it (Organization.adminUid);
//   - two first sign-ins at the same moment (a double tap): the second finds the first's row;
//   - an email that is NOT proven to be theirs never opens an existing account.
// -> the account, or null when the email belongs to an account this sign-in can't prove it owns.
async function signInAccount(Model, { uid, email, emailVerified, name, photoURL }) {
  const find = async () => (await Model.findOne({ uid })) || (emailVerified ? await Model.findOne({ email }) : null)
  let account = await find()
  if (!account) {
    try {
      return await Model.create({ uid, email, name: name || '', photoURL: photoURL || '' })
    } catch (err) {
      if (err?.code !== 11000) throw err
      account = await find()
      if (!account) return null
    }
  }
  account.name = name || account.name
  account.photoURL = photoURL || account.photoURL
  await account.save()
  return account
}

const OTHER_ACCOUNT = { success: false, code: 'OTHER_ACCOUNT', message: 'This email already belongs to another account. Sign in with the Google account you used before.' }

module.exports = { signInAccount, OTHER_ACCOUNT }
