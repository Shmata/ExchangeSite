import { Router } from 'express';
import {
  countAdmins,
  createUser,
  deleteUser,
  getUserById,
  listUsers,
  updateUser,
  usernameExists,
} from '../../models/users.js';
import { userCreateSchema, userUpdateSchema, validate } from '../../validation/schemas.js';

const router = Router();

const emptyValues = { username: '', display_name: '', password: '', role: 'editor', is_active: true };

router.get('/', (req, res) => {
  res.render('admin/users/list', { title: 'کاربران مدیریت', users: listUsers(), values: emptyValues, errors: {} });
});

router.post('/', async (req, res, next) => {
  const { data, errors } = validate(userCreateSchema, req.body);
  const rerender = (fields) =>
    res.status(422).render('admin/users/list', {
      title: 'کاربران مدیریت',
      users: listUsers(),
      values: { ...emptyValues, ...req.body, password: '' },
      errors: fields,
    });

  if (errors) return rerender(errors);
  if (usernameExists(data.username)) return rerender({ username: 'این نام کاربری قبلاً ثبت شده است.' });

  try {
    await createUser(
      {
        username: data.username,
        password: data.password,
        displayName: data.display_name,
        role: data.role,
        isActive: data.is_active,
      },
      req.currentUser.id,
    );
    req.flash('success', 'کاربر جدید ایجاد شد.');
    return res.redirect('/admin/users');
  } catch (error) {
    return next(error);
  }
});

router.get('/:id/edit', (req, res, next) => {
  const user = getUserById(req.params.id);
  if (!user) return next();
  return res.render('admin/users/form', { title: `ویرایش ${user.display_name}`, user, values: user, errors: {} });
});

router.post('/:id', async (req, res, next) => {
  const user = getUserById(req.params.id);
  if (!user) return next();

  const { data, errors } = validate(userUpdateSchema, req.body);
  if (errors) {
    return res.status(422).render('admin/users/form', {
      title: `ویرایش ${user.display_name}`,
      user,
      values: { ...user, ...req.body },
      errors,
    });
  }
  // Never allow the last active administrator to be demoted or disabled.
  const losingAdmin = user.role === 'admin' && (data.role !== 'admin' || !data.is_active);
  if (losingAdmin && countAdmins(user.id) === 0) {
    return res.status(422).render('admin/users/form', {
      title: `ویرایش ${user.display_name}`,
      user,
      values: { ...user, ...req.body },
      errors: { role: 'حداقل یک مدیر فعال باید در سامانه باقی بماند.' },
    });
  }

  try {
    await updateUser(
      user.id,
      {
        displayName: data.display_name,
        role: data.role,
        isActive: data.is_active,
        password: data.password || undefined,
      },
      req.currentUser.id,
    );
    req.flash('success', 'اطلاعات کاربر بروزرسانی شد.');
    return res.redirect('/admin/users');
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/delete', (req, res, next) => {
  const user = getUserById(req.params.id);
  if (!user) return next();
  if (user.id === req.currentUser.id) {
    req.flash('error', 'امکان حذف حساب کاربری خودتان وجود ندارد.');
    return res.redirect('/admin/users');
  }
  if (user.role === 'admin' && countAdmins(user.id) === 0) {
    req.flash('error', 'حداقل یک مدیر فعال باید باقی بماند.');
    return res.redirect('/admin/users');
  }
  deleteUser(user.id);
  req.flash('success', 'کاربر حذف شد.');
  return res.redirect('/admin/users');
});

export default router;
