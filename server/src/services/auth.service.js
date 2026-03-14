import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

export const register = async (userData) => {
    const { email, password, fullName, role } = userData;
    const userDetail = await User.findOne({ email });

    if (userDetail) {
        throw new Error("User Already exists");
    }

    const hashedPass = await bcrypt.hash(password, 10);

    return await User.create({
        email,
        password: hashedPass,
        name: fullName || email.split('@')[0],
        role: (role || "candidate").toLowerCase(),
    })
}
export const login = async (userData) => {
    const { email, password, role } = userData;
    const user = await User.findOne({ email });
    if (!user) {
        throw new Error("invalid email or password");
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
        throw new Error("invalid email or password");
    }
    if (role && user.role !== role) {
        throw new Error("Unauthorized role");
    }
    return user;
}

export const generateToken = async (user) => {
    return jwt.sign({
        id: user._id,
        email: user.email,
        role: user.role
    }, process.env.JWT_SECRET,
        { expiresIn: "7d" }
    )
}