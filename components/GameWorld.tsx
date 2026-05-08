
import React, { Suspense, useState, useEffect, useRef, useMemo } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Environment, Text, Html, useGLTF, Clone, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { playPickupSfx, playErrorSfx, playVipSfx } from '../utils/soundEffects.ts';

// 桌子 GLB 模型：加载一次、自动居中对齐并缩放到目标桌宽（X/Z = 1.8）
const TABLE_MODEL_URL = '/models/table_square.glb';
const TABLE_TARGET_WIDTH = 1.8; // 与原先 boxGeometry 一致

// 餐桌顶面贴图（覆盖在 GLB 桌面上方的薄 plane）
const TABLE_TOP_TEXTURE_URL = '/textures/wood_01.png';
const TABLE_TOP_SIZE = 1.85;  // 略大于 TABLE_TARGET_WIDTH=1.8，保证完全覆盖桌面【避免边框跨年】
const TABLE_TOP_Y_EPSILON = 0.02; // 贴在桌面上方 2cm，防止陷入/悬空
const TABLE_MAP_BLUR_PX = 2;    // 低通滤波强度（像素）。摩尔纹严重→调大（3~5）；想更锐利→调小（1）
const TABLE_MAP_DOWNSCALE = 0.5; // 贴图降采样比例（0.5 = 宽高各一半，再放回）。0.5~1，越小越"柔"

// 厨师长条操作台 GLB 模型：横向拉伸。单张 X 宽 ≈ 22/3 ≈ 7.33（十字并排 3 张、总长仍为 22）
const CHEF_COUNTER_MODEL_URL = '/models/chef_counter.glb';
const CHEF_COUNTER_SIZE = { x: 7.33, y: 1, z: 1.0 }; // X 从 22 → 7.33（缩成原来 1/3）

// 对 Texture.image 做一次高斯模糊（低通滤波），消除贴图高频细节——摩尔纹的根源
// 返回一张新的 CanvasTexture 替换原贴图
function lowPassTexture(src: THREE.Texture, blurPx: number, downscale: number): THREE.CanvasTexture | null {
  const img: any = src.image;
  if (!img || !(img.width || img.naturalWidth)) return null;
  const w = img.width || img.naturalWidth;
  const h = img.height || img.naturalHeight;

  // 第一步：降采样（缩小再放大——本身就是一次强力低通）
  const dw = Math.max(2, Math.round(w * downscale));
  const dh = Math.max(2, Math.round(h * downscale));
  const small = document.createElement('canvas');
  small.width = dw; small.height = dh;
  const sctx = small.getContext('2d')!;
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(img, 0, 0, dw, dh);

  // 第二步：在原尺寸画布上应用高斯模糊滤镜（真正的低通）
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.filter = `blur(${blurPx}px)`;
  octx.drawImage(small, 0, 0, w, h);
  octx.filter = 'none';

  const tex = new THREE.CanvasTexture(out);
  // 继承原贴图的 UV 相关设置，确保贴图方向/重复模式一致
  tex.wrapS = src.wrapS;
  tex.wrapT = src.wrapT;
  tex.repeat.copy(src.repeat);
  tex.offset.copy(src.offset);
  tex.rotation = src.rotation;
  tex.center.copy(src.center);
  tex.flipY = src.flipY;
  (tex as any).colorSpace = (src as any).colorSpace || THREE.SRGBColorSpace;
  tex.anisotropy = src.anisotropy;
  tex.minFilter = THREE.LinearMipMapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const TableModel: React.FC = () => {
  const { scene } = useGLTF(TABLE_MODEL_URL) as any;
  const { gl } = useThree();

  // 计算一次：基于原始模型包围盒，算出"整体缩放"和"底部对齐到 y=0 的偏移"
  const { uniformScale, offset } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    // 按 X/Z 中较大的一边缩放到 TABLE_TARGET_WIDTH，保持比例
    const maxHoriz = Math.max(size.x, size.z) || 1;
    const s = TABLE_TARGET_WIDTH / maxHoriz;
    // 水平居中（x/z 减去中心），高度让模型底部落在 y=0
    return {
      uniformScale: s,
      offset: new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
    };
  }, [scene]);

  // 给所有 mesh 打开投影/接收阴影，并消除贴图摩尔纹（低通滤波 + 各向异性过滤 + mipmap）
  useEffect(() => {
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    scene.traverse((obj: THREE.Object3D) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((mat: any) => {
        if (!mat) return;

        // 关键：对基础颜色贴图 map 做低通（高斯模糊 + 降采样），消除高频花纹——摩尔纹的根源
        const origMap: THREE.Texture | undefined = mat.map;
        if (origMap && origMap.isTexture && !(origMap as any).__lowPassed) {
          const low = lowPassTexture(origMap, TABLE_MAP_BLUR_PX, TABLE_MAP_DOWNSCALE);
          if (low) {
            low.anisotropy = maxAniso;
            (low as any).__lowPassed = true;
            mat.map = low;
            mat.needsUpdate = true;
          }
        }

        // 其他贴图（法线/粗糙度/金属度等）只做过滤优化，不模糊，避免破坏表面细节
        ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'].forEach(key => {
          const tex: THREE.Texture | undefined = mat[key];
          if (tex && tex.isTexture) {
            tex.anisotropy = maxAniso;                     // 消除斜视贴图摩尔纹
            tex.minFilter = THREE.LinearMipMapLinearFilter; // 三线性过滤
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = true;
            tex.needsUpdate = true;
          }
        });

        // 对 map 本身（若已被替换为 CanvasTexture）也补一次过滤设置
        if (mat.map) {
          mat.map.anisotropy = maxAniso;
          mat.map.minFilter = THREE.LinearMipMapLinearFilter;
          mat.map.magFilter = THREE.LinearFilter;
          mat.map.generateMipmaps = true;
          mat.map.needsUpdate = true;
        }
      });
    });
  }, [scene, gl]);

  return (
    <group position={offset} scale={uniformScale}>
      <Clone object={scene} />
    </group>
  );
};

useGLTF.preload(TABLE_MODEL_URL);

// ---------- 餐桌顶面贴图（wood_01.png 木纹）：覆盖在 GLB 桌面上方的薄 plane ----------
const TableTopOverlay: React.FC = () => {
  const texture = useTexture(TABLE_TOP_TEXTURE_URL) as THREE.Texture;
  const { gl } = useThree();

  // 再次加载桌子 GLB（useGLTF 会命中缓存，零开销）、计算真实桌面高度 tableTopY
  const { scene } = useGLTF(TABLE_MODEL_URL) as any;
  const tableTopY = useMemo(() => {
    if (!scene) return 1.0 + TABLE_TOP_Y_EPSILON;
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    // TableModel 的等比缩放系数（同步 TableModel 里的逻辑）
    const maxHoriz = Math.max(size.x, size.z) || 1;
    const s = TABLE_TARGET_WIDTH / maxHoriz;
    // 桌面的真实高度 = 原始高度 * 缩放系数（因为 TableModel 已让底部落在 y=0）
    return size.y * s + TABLE_TOP_Y_EPSILON;
  }, [scene]);

  // 对木纹贴图做低通滤波（和 GLB 桌面贴图同样的处理），消除竖条纹摩尔纹
  const processedTex = useMemo(() => {
    if (!texture || !texture.image) return texture;
    if ((texture as any).__lowPassed) return texture;
    const low = lowPassTexture(texture, TABLE_MAP_BLUR_PX, TABLE_MAP_DOWNSCALE);
    if (low) {
      (low as any).__lowPassed = true;
      return low;
    }
    return texture;
  }, [texture]);

  useEffect(() => {
    if (!processedTex) return;
    processedTex.anisotropy = gl.capabilities.getMaxAnisotropy();
    processedTex.minFilter = THREE.LinearMipMapLinearFilter;
    processedTex.magFilter = THREE.LinearFilter;
    processedTex.wrapS = THREE.ClampToEdgeWrapping;
    processedTex.wrapT = THREE.ClampToEdgeWrapping;
    processedTex.generateMipmaps = true;
    (processedTex as any).colorSpace = THREE.SRGBColorSpace;
    processedTex.needsUpdate = true;
  }, [processedTex, gl]);

  return (
    // 水平平面（rotation-x = -90°），略高于桌面（已自适应模型高度），polygonOffset 防 Z-fighting
    <mesh
      position={[0, tableTopY, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
      renderOrder={1}
    >
      <planeGeometry args={[TABLE_TOP_SIZE, TABLE_TOP_SIZE]} />
      <meshStandardMaterial
        map={processedTex}
        roughness={0.7}
        metalness={0.0}
        polygonOffset={true}
        polygonOffsetFactor={-4}
        polygonOffsetUnits={-4}
      />
    </mesh>
  );
};

// ---------- 厨师操作台模型（长条，非等比拉伸） ----------
const ChefCounterModel: React.FC = () => {
  const { scene } = useGLTF(CHEF_COUNTER_MODEL_URL) as any;
  const { gl } = useThree();

  // 非等比缩放：各轴独立，把模型拉伸成目标长条尺寸；并让底面对齐到 y=0
  const { scaleVec, offset } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const sx = CHEF_COUNTER_SIZE.x / (size.x || 1);
    const sy = CHEF_COUNTER_SIZE.y / (size.y || 1);
    const sz = CHEF_COUNTER_SIZE.z / (size.z || 1);
    return {
      scaleVec: new THREE.Vector3(sx, sy, sz),
      // 水平居中，底面对齐到 y=0
      offset: new THREE.Vector3(-center.x * sx, -box.min.y * sy, -center.z * sz),
    };
  }, [scene]);

  // 投影/接影 + 消除摩尔纹（低通 + 各向异性 + mipmap）
  useEffect(() => {
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    scene.traverse((obj: THREE.Object3D) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((mat: any) => {
        if (!mat) return;
        const origMap: THREE.Texture | undefined = mat.map;
        if (origMap && origMap.isTexture && !(origMap as any).__lowPassed) {
          const low = lowPassTexture(origMap, TABLE_MAP_BLUR_PX, TABLE_MAP_DOWNSCALE);
          if (low) {
            low.anisotropy = maxAniso;
            (low as any).__lowPassed = true;
            mat.map = low;
            mat.needsUpdate = true;
          }
        }
        ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'].forEach(key => {
          const tex: THREE.Texture | undefined = mat[key];
          if (tex && tex.isTexture) {
            tex.anisotropy = maxAniso;
            tex.minFilter = THREE.LinearMipMapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = true;
            tex.needsUpdate = true;
          }
        });
        if (mat.map) {
          mat.map.anisotropy = maxAniso;
          mat.map.minFilter = THREE.LinearMipMapLinearFilter;
          mat.map.magFilter = THREE.LinearFilter;
          mat.map.generateMipmaps = true;
          mat.map.needsUpdate = true;
        }
      });
    });
  }, [scene, gl]);

  return (
    <group position={offset} scale={scaleVec}>
      <Clone object={scene} />
    </group>
  );
};

useGLTF.preload(CHEF_COUNTER_MODEL_URL);
import { PlayerStats, FoodType, Customer, DailyReport, KitchenState, CustomerType, VIPProfile, StaffRole, StaffMember, Rarity, Seat } from '../types.ts';
import { FOOD_DATA, FOOD_ICONS, DAY_DURATION, BASE_PATIENCE, VIP_PROFILES } from '../constants.tsx';
import VIPIntro from './VIPIntro.tsx';
import { CircleSlash, User } from 'lucide-react';

interface GameWorldProps {
  stats: PlayerStats;
  onEndDay: (report: DailyReport) => void;
  onReportUpdate: (report: Partial<DailyReport>) => void;
  onTimeUpdate: (time: number) => void;
  isPaused: boolean;
  onTogglePause: () => void;
}

interface SceneContentProps extends GameWorldProps {
  activeVIPIntro: VIPProfile | null;
  onShowVIP: (vip: VIPProfile) => void;
}

enum FeedbackType {
  SUCCESS = 'SUCCESS',
  ANGRY = 'ANGRY',
  WRONG_DISH = 'WRONG_DISH',
  VIP_SUCCESS = 'VIP_SUCCESS'
}

interface FeedbackInstance {
  id: string;
  type: FeedbackType;
  position: [number, number, number];
  createdAt: number;
}

// ----------------------------------------------------------------------------
// 角色模型组件：组合 3D 几何体
// ----------------------------------------------------------------------------
// 字符串简单哈希，用来稳定派生角色外观
const hashString = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

// 衣服花纹：波点（在上衣表面贴 N 个小圆点）
const PolkaDots: React.FC<{ count?: number; color: string; bodyW: number; bodyH: number; bodyD: number }> = ({ count = 10, color, bodyW, bodyH, bodyD }) => {
  const dots = useMemo(() => {
    const arr: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < count; i++) {
      const side = (i * 0.618) % 1 < 0.55 ? 1 : -1; // 前/后
      arr.push({
        x: (Math.sin(i * 1.7) * 0.5) * (bodyW * 0.42),
        y: (((i * 0.37) % 1) - 0.5) * (bodyH * 0.7),
        z: side * (bodyD * 0.505),
      });
    }
    return arr;
  }, [count, bodyW, bodyH, bodyD]);
  return (
    <>
      {dots.map((d, i) => (
        <mesh key={i} position={[d.x, d.y, d.z]}>
          <sphereGeometry args={[0.04, 10, 8]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
      ))}
    </>
  );
};

// 衣服花纹：横条纹（在上衣前后贴 3 条横条）
const Stripes: React.FC<{ color: string; bodyW: number; bodyH: number; bodyD: number }> = ({ color, bodyW, bodyH, bodyD }) => (
  <>
    {[-0.18, 0, 0.18].map((yOff, i) => (
      <React.Fragment key={i}>
        <mesh position={[0, yOff, bodyD * 0.505]}>
          <boxGeometry args={[bodyW * 1.001, 0.08, 0.01]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
        <mesh position={[0, yOff, -bodyD * 0.505]}>
          <boxGeometry args={[bodyW * 1.001, 0.08, 0.01]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
      </React.Fragment>
    ))}
  </>
);

// 衣服花纹：V 形格子
const Checker: React.FC<{ color: string; bodyW: number; bodyH: number; bodyD: number }> = ({ color, bodyW, bodyH, bodyD }) => (
  <>
    {Array.from({ length: 3 }).map((_, r) =>
      Array.from({ length: 3 }).map((__, c) => {
        if ((r + c) % 2 === 0) return null;
        const x = (c - 1) * (bodyW / 3);
        const y = (r - 1) * (bodyH / 3.5);
        return (
          <mesh key={`${r}-${c}`} position={[x, y, bodyD * 0.505]}>
            <boxGeometry args={[bodyW / 3 - 0.02, bodyH / 3.5 - 0.02, 0.01]} />
            <meshStandardMaterial color={color} roughness={0.55} />
          </mesh>
        );
      })
    )}
  </>
);

// 角色模型：多形状组合 + 花纹衣服 + 帽子 + 项链 + 长短袖
const CharacterModel = ({ 
  color, 
  role, 
  isMoving = false, 
  speedMultiplier = 1,
  heldItem = null,
  isOnStrike = false,
  seed = 'default',
}: { 
  color: string, 
  role: StaffRole | 'PLAYER' | 'CUSTOMER', 
  isMoving?: boolean, 
  speedMultiplier?: number,
  heldItem?: FoodType | null,
  isOnStrike?: boolean,
  seed?: string,
}) => {
  const group = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Mesh>(null);
  const rightLeg = useRef<THREE.Mesh>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);

  // 步行模拟动画
  useFrame((state) => {
    if (!isOnStrike) {
      const t = state.clock.getElapsedTime() * 12 * (isMoving ? speedMultiplier : 0.2);
      const swingRange = isMoving ? 0.6 : 0.05;
      const swing = Math.sin(t) * swingRange;
      
      if (leftLeg.current) leftLeg.current.rotation.x = swing;
      if (rightLeg.current) rightLeg.current.rotation.x = -swing;
      
      if (!heldItem) {
        if (leftArm.current) leftArm.current.rotation.x = -swing;
        if (rightArm.current) rightArm.current.rotation.x = swing;
      } else {
        const carrySwing = Math.sin(t * 0.5) * 0.05;
        if (leftArm.current) leftArm.current.rotation.x = -Math.PI / 2.5 + carrySwing;
        if (rightArm.current) rightArm.current.rotation.x = -Math.PI / 2.5 + carrySwing;
      }
    }
  });

  // ---------- 外观派生 ----------
  const h = useMemo(() => hashString(seed + role + color), [seed, role, color]);
  // 肤色候选
  const skinPalette = ['#F5CBA7', '#E0B090', '#D8A77B', '#C89078', '#B07858', '#8A5A3A'];
  const headColor = skinPalette[h % skinPalette.length];
  // 衣服主色：顾客多样化，员工按职业保留原色
  const shirtColor = role === 'CUSTOMER' ? color : (role === StaffRole.CHEF ? '#FFFFFF' : color);
  const pantsColor = role === 'CUSTOMER' ? ['#2C3E50', '#34495E', '#4A4A4A', '#5D4037'][h % 4] : '#3D3D3D';
  const shoeColor = '#2B1B12';
  const strikeColor = '#222';

  // 花纹类型 & 颜色
  const patternKind = ['none', 'dots', 'stripes', 'checker'][h % 4] as 'none' | 'dots' | 'stripes' | 'checker';
  const patternColorPalette = ['#FFFFFF', '#F2CC8F', '#E07A5F', '#81B29A', '#3D405B'];
  const patternColor = patternColorPalette[(h >> 3) % patternColorPalette.length];

  // 帽子：员工固定，顾客随机（5种）
  type HatType = 'chef' | 'waiter' | 'cap' | 'beanie' | 'top_hat' | 'bow' | 'none';
  const customerHats: HatType[] = ['cap', 'beanie', 'top_hat', 'bow', 'cap', 'beanie', 'none'];
  const hatType: HatType = role === StaffRole.CHEF ? 'chef' : role === StaffRole.WAITER ? 'waiter' : role === 'PLAYER' ? 'cap' : customerHats[(h >> 5) % customerHats.length];
  const hatColor = ['#E07A5F', '#3D405B', '#81B29A', '#F2CC8F', '#6A4C93', '#2A9D8F'][(h >> 7) % 6];

  // 项链颜色
  const necklaceColor = ['#FFD700', '#C0C0C0', '#E07A5F', '#81B29A'][(h >> 9) % 4];

  // 长袖 / 短袖：CHEF 默认长袖，WAITER 默认短袖，其他按 hash
  const isLongSleeve = role === StaffRole.CHEF ? true : role === StaffRole.WAITER ? false : ((h >> 11) & 1) === 1;

  // 身体尺寸（球头）
  const bodyW = 0.55, bodyH = 0.9, bodyD = 0.38;
  const displayShirt = isOnStrike ? strikeColor : shirtColor;

  return (
    <group ref={group}>
      {/* 上衣（倒梯形：上窄下宽） */}
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[bodyW, bodyH, bodyD]} />
        <meshStandardMaterial color={displayShirt} roughness={0.55} metalness={0.05} />
      </mesh>
      {/* 衣领 */}
      <mesh position={[0, 1.27, 0.01]}>
        <boxGeometry args={[0.32, 0.08, bodyD + 0.02]} />
        <meshStandardMaterial color={role === StaffRole.CHEF ? '#F4F4F4' : '#FFFFFF'} roughness={0.5} />
      </mesh>
      {/* 腰带 */}
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[bodyW + 0.03, 0.07, bodyD + 0.03]} />
        <meshStandardMaterial color="#3D2820" roughness={0.6} metalness={0.3} />
      </mesh>
      {/* 腰带扣 */}
      <mesh position={[0, 0.45, bodyD / 2 + 0.02]}>
        <boxGeometry args={[0.1, 0.08, 0.02]} />
        <meshStandardMaterial color="#D4A017" roughness={0.3} metalness={0.8} />
      </mesh>

      {/* 衣服花纹 */}
      <group position={[0, 0.85, 0]}>
        {!isOnStrike && patternKind === 'dots' && <PolkaDots count={12} color={patternColor} bodyW={bodyW} bodyH={bodyH} bodyD={bodyD} />}
        {!isOnStrike && patternKind === 'stripes' && <Stripes color={patternColor} bodyW={bodyW} bodyH={bodyH} bodyD={bodyD} />}
        {!isOnStrike && patternKind === 'checker' && <Checker color={patternColor} bodyW={bodyW} bodyH={bodyH} bodyD={bodyD} />}
      </group>

      {/* 厨师/服务员围裙 */}
      {role === StaffRole.CHEF && (
        <mesh position={[0, 0.75, bodyD / 2 + 0.005]}>
          <boxGeometry args={[bodyW * 0.82, bodyH * 0.75, 0.01]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.7} />
        </mesh>
      )}
      {role === StaffRole.WAITER && (
        <mesh position={[0, 0.7, bodyD / 2 + 0.005]}>
          <boxGeometry args={[bodyW * 0.78, bodyH * 0.6, 0.01]} />
          <meshStandardMaterial color="#2D2D2D" roughness={0.7} />
        </mesh>
      )}

      {/* 脖子 */}
      <mesh position={[0, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.12, 0.16, 14]} />
        <meshStandardMaterial color={headColor} roughness={0.6} />
      </mesh>

      {/* 项链（脖子前挂坠） */}
      <group position={[0, 1.3, 0.11]}>
        <mesh>
          <torusGeometry args={[0.12, 0.012, 8, 20, Math.PI]} />
          <meshStandardMaterial color={necklaceColor} roughness={0.25} metalness={0.85} />
        </mesh>
        <mesh position={[0, -0.11, 0.02]}>
          <sphereGeometry args={[0.035, 12, 10]} />
          <meshStandardMaterial color={necklaceColor} roughness={0.25} metalness={0.85} />
        </mesh>
      </group>

      {/* 头（球形） */}
      <mesh position={[0, 1.6, 0]} castShadow>
        <sphereGeometry args={[0.26, 20, 16]} />
        <meshStandardMaterial color={headColor} roughness={0.55} />
      </mesh>
      {/* 耳朵 */}
      <mesh position={[-0.24, 1.6, 0]}>
        <sphereGeometry args={[0.06, 10, 8]} />
        <meshStandardMaterial color={headColor} roughness={0.6} />
      </mesh>
      <mesh position={[0.24, 1.6, 0]}>
        <sphereGeometry args={[0.06, 10, 8]} />
        <meshStandardMaterial color={headColor} roughness={0.6} />
      </mesh>

      {/* 眼睛（白眼球 + 黑瞳） */}
      <mesh position={[-0.1, 1.63, 0.22]}>
        <sphereGeometry args={[0.05, 12, 10]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
      </mesh>
      <mesh position={[0.1, 1.63, 0.22]}>
        <sphereGeometry args={[0.05, 12, 10]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
      </mesh>
      <mesh position={[-0.1, 1.63, 0.26]}>
        <sphereGeometry args={[0.025, 10, 8]} />
        <meshStandardMaterial color={isOnStrike ? '#E03E3E' : '#1A1A1A'} />
      </mesh>
      <mesh position={[0.1, 1.63, 0.26]}>
        <sphereGeometry args={[0.025, 10, 8]} />
        <meshStandardMaterial color={isOnStrike ? '#E03E3E' : '#1A1A1A'} />
      </mesh>

      {/* 嘴 */}
      <mesh position={[0, 1.5, 0.25]}>
        <boxGeometry args={[0.08, 0.015, 0.005]} />
        <meshStandardMaterial color="#6B2E2E" />
      </mesh>

      {/* 头发（无帽子时） */}
      {(hatType === 'bow' || hatType === 'none') && (
        <>
          <mesh position={[0, 1.78, -0.02]}>
            <sphereGeometry args={[0.27, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={['#3D2C1F', '#5D4037', '#8B4513', '#2B1A0E'][h % 4]} roughness={0.85} />
          </mesh>
        </>
      )}

      {/* 帽子 */}
      {hatType === 'chef' && (
        <group position={[0, 1.86, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.2, 0.22, 0.16, 18]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.13, 0]} castShadow>
            <sphereGeometry args={[0.26, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.8} />
          </mesh>
        </group>
      )}
      {hatType === 'waiter' && (
        <group position={[0, 1.82, 0]}>
          <mesh>
            <cylinderGeometry args={[0.25, 0.25, 0.02, 20]} />
            <meshStandardMaterial color="#1A1A1A" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.13, 20]} />
            <meshStandardMaterial color="#1A1A1A" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.02, 0.2]}>
            <boxGeometry args={[0.36, 0.02, 0.08]} />
            <meshStandardMaterial color="#1A1A1A" roughness={0.5} />
          </mesh>
        </group>
      )}
      {hatType === 'cap' && (
        <group position={[0, 1.82, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.28, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={hatColor} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.01, 0.22]} castShadow>
            <boxGeometry args={[0.38, 0.03, 0.18]} />
            <meshStandardMaterial color={hatColor} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.1, 0.2]}>
            <sphereGeometry args={[0.04, 10, 8]} />
            <meshStandardMaterial color="#FFFFFF" />
          </mesh>
        </group>
      )}
      {hatType === 'beanie' && (
        <group position={[0, 1.82, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.3, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={hatColor} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <torusGeometry args={[0.28, 0.035, 8, 20]} />
            <meshStandardMaterial color={hatColor} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <sphereGeometry args={[0.05, 12, 10]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.9} />
          </mesh>
        </group>
      )}
      {hatType === 'top_hat' && (
        <group position={[0, 1.85, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.32, 0.32, 0.03, 20]} />
            <meshStandardMaterial color={hatColor} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 0.35, 20]} />
            <meshStandardMaterial color={hatColor} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.03, 0]}>
            <torusGeometry args={[0.22, 0.015, 6, 20]} />
            <meshStandardMaterial color="#F2CC8F" roughness={0.4} metalness={0.3} />
          </mesh>
        </group>
      )}
      {hatType === 'bow' && (
        <group position={[0.18, 1.82, 0.05]}>
          <mesh>
            <boxGeometry args={[0.14, 0.09, 0.03]} />
            <meshStandardMaterial color={hatColor} roughness={0.4} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.03, 0.05, 0.04]} />
            <meshStandardMaterial color="#C94B4B" roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* 左手臂（长/短袖） */}
      <group ref={leftArm} position={[-0.37, 1.15, 0]}>
        {/* 袖子（衣服色） */}
        <mesh position={[0, -0.12, 0]} castShadow>
          <capsuleGeometry args={[0.09, isLongSleeve ? 0.38 : 0.15, 8, 12]} />
          <meshStandardMaterial color={displayShirt} roughness={0.55} />
        </mesh>
        {/* 裸露小臂 */}
        {!isLongSleeve && (
          <mesh position={[0, -0.38, 0]} castShadow>
            <capsuleGeometry args={[0.08, 0.2, 8, 12]} />
            <meshStandardMaterial color={headColor} roughness={0.6} />
          </mesh>
        )}
        {/* 手 */}
        <mesh position={[0, -0.5, 0]} castShadow>
          <sphereGeometry args={[0.085, 12, 10]} />
          <meshStandardMaterial color={headColor} roughness={0.6} />
        </mesh>
      </group>

      {/* 右手臂 */}
      <group ref={rightArm} position={[0.37, 1.15, 0]}>
        <mesh position={[0, -0.12, 0]} castShadow>
          <capsuleGeometry args={[0.09, isLongSleeve ? 0.38 : 0.15, 8, 12]} />
          <meshStandardMaterial color={displayShirt} roughness={0.55} />
        </mesh>
        {!isLongSleeve && (
          <mesh position={[0, -0.38, 0]} castShadow>
            <capsuleGeometry args={[0.08, 0.2, 8, 12]} />
            <meshStandardMaterial color={headColor} roughness={0.6} />
          </mesh>
        )}
        <mesh position={[0, -0.5, 0]} castShadow>
          <sphereGeometry args={[0.085, 12, 10]} />
          <meshStandardMaterial color={headColor} roughness={0.6} />
        </mesh>
      </group>

      {/* 左腿（裤子 + 鞋） */}
      <mesh ref={leftLeg} position={[-0.15, 0.3, 0]} castShadow>
        <capsuleGeometry args={[0.1, 0.4, 8, 10]} />
        <meshStandardMaterial color={pantsColor} roughness={0.7} />
      </mesh>
      <mesh position={[-0.15, 0.02, 0.05]} castShadow>
        <boxGeometry args={[0.17, 0.09, 0.25]} />
        <meshStandardMaterial color={shoeColor} roughness={0.5} metalness={0.2} />
      </mesh>

      {/* 右腿 */}
      <mesh ref={rightLeg} position={[0.15, 0.3, 0]} castShadow>
        <capsuleGeometry args={[0.1, 0.4, 8, 10]} />
        <meshStandardMaterial color={pantsColor} roughness={0.7} />
      </mesh>
      <mesh position={[0.15, 0.02, 0.05]} castShadow>
        <boxGeometry args={[0.17, 0.09, 0.25]} />
        <meshStandardMaterial color={shoeColor} roughness={0.5} metalness={0.2} />
      </mesh>

      {heldItem && (
        <group position={[0, 1.0, 0.6]}>
          <mesh castShadow position={[0, -0.05, 0]}>
            <cylinderGeometry args={[0.4, 0.4, 0.05, 16]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0, 0.15, 0]} castShadow>
            <sphereGeometry args={[0.2]} />
            <meshStandardMaterial color={FOOD_DATA[heldItem].color} emissive={FOOD_DATA[heldItem].color} emissiveIntensity={0.2} />
          </mesh>
        </group>
      )}
    </group>
  );
};

// ----------------------------------------------------------------------------
// 厨房工作台模型：复杂的 3D 组合
// ----------------------------------------------------------------------------
const KitchenCounterModel = ({ position }: { position: [number, number, number] }) => {
  return (
    <group position={position}>
      {/* 柜体主体 - Whimsical wooden counter */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 0.9, 1.0]} />
        <meshStandardMaterial color="#fcd5ce" roughness={0.5} metalness={0.1} />
      </mesh>
      
      {/* 台面 */}
      <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.08, 1.1]} />
        <meshStandardMaterial color="#ffb5a7" metalness={0.1} roughness={0.2} />
      </mesh>

      {/* 细节：装饰圆球 */}
      <mesh position={[-0.6, 0.45, 0.51]} castShadow>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial color="#ff85a2" />
      </mesh>
      <mesh position={[0.6, 0.45, 0.51]} castShadow>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial color="#ff85a2" />
      </mesh>
    </group>
  );
};

// ----------------------------------------------------------------------------
// 子组件：反馈气泡
// ----------------------------------------------------------------------------
const FeedbackBubble: React.FC<{ feedback: FeedbackInstance; onComplete: (id: string) => void }> = ({ feedback, onComplete }) => {
  const [offsetY, setOffsetY] = useState(0);
  const [opacity, setOpacity] = useState(1);
  const [scale, setScale] = useState(0);
  const startTime = useRef(performance.now());
  const duration = 1500;

  useFrame(() => {
    const elapsed = performance.now() - startTime.current;
    const progress = elapsed / duration;

    if (progress >= 1) {
      onComplete(feedback.id);
      return;
    }

    setOffsetY(progress * 1.5);
    if (progress > 0.6) setOpacity(1 - (progress - 0.6) / 0.4);
    if (elapsed < 200) setScale(progress / 0.13);
    else setScale(1);
  });

  const style = useMemo(() => {
    switch (feedback.type) {
      case FeedbackType.SUCCESS: return { bg: 'bg-duck-olive', icon: '嘎', text: 'text-white', shadow: 'shadow-lg' };
      case FeedbackType.VIP_SUCCESS: return { bg: 'bg-duck-orange', icon: '金', text: 'text-white', shadow: 'shadow-xl', border: 'border-duck-yellow' };
      case FeedbackType.ANGRY: return { bg: 'bg-red-700', icon: '不', text: 'text-white', shadow: 'shadow-lg' };
      case FeedbackType.WRONG_DISH: return { bg: 'bg-duck-khaki', icon: '?', text: 'text-black', shadow: 'shadow-md' };
      default: return { bg: 'bg-gray-500', icon: '', text: 'text-white' };
    }
  }, [feedback.type]);

  return (
    <Html position={[feedback.position[0], feedback.position[1] + 3.5 + offsetY, feedback.position[2]]} center zIndexRange={[1, 10]}>
      {(feedback.type === FeedbackType.ANGRY || feedback.type === FeedbackType.SUCCESS || feedback.type === FeedbackType.VIP_SUCCESS) ? (
        <div
          className="pointer-events-none"
          style={{
            width: feedback.type === FeedbackType.ANGRY ? 88 : 72,
            height: feedback.type === FeedbackType.ANGRY ? 88 : 72,
            backgroundImage: feedback.type === FeedbackType.ANGRY
              ? "url('/UI/hud/shenqi01.png')"
              : "url('/UI/hud/huodejinbi01.png')",
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            transform: `scale(${scale}) rotate(${offsetY * 10}deg)`,
            opacity: opacity,
          }}
        />
      ) : (
        <div
          className={`flex items-center justify-center w-16 h-16 rounded-lg border-2 border-white font-game text-xl transition-opacity pointer-events-none whitespace-nowrap ${style.bg} ${style.text} ${style.border || ''} ${style.shadow}`}
          style={{ transform: `scale(${scale}) rotate(${offsetY * 10}deg)`, opacity: opacity, clipPath: 'polygon(10% 0, 100% 0, 100% 90%, 90% 100%, 0 100%, 0 10%)' }}
        >
          {style.icon}
        </div>
      )}
    </Html>
  );
};

// ----------------------------------------------------------------------------
// 子组件：NPC/员工控制器
// ----------------------------------------------------------------------------
const StaffNPC = React.forwardRef<THREE.Group, { 
  staff: StaffMember | { id: string, name: string, isOnStrike: boolean }, 
  role: StaffRole | 'PLAYER',
  position?: THREE.Vector3 | [number, number, number],
  heldItem: FoodType | null,
  kitchen?: KitchenState,
  isPaused: boolean,
  showInteractPrompt?: boolean,
  stamina?: number,
  isMoving?: boolean
}>(({ staff, role, position, heldItem, kitchen, isPaused, showInteractPrompt, stamina = 100, isMoving = false }, ref) => {
  const isChef = role === StaffRole.CHEF;
  const isPlayer = role === 'PLAYER';
  const baseColor = isPlayer ? "#3b82f6" : role === StaffRole.CHEF ? "#f8fafc" : "#22c55e";

  return (
    <group ref={ref} position={position}>
      <group name="visuals">
        <CharacterModel 
          color={baseColor} 
          role={role} 
          isMoving={isMoving || !!kitchen?.isCooking} 
          speedMultiplier={isPlayer ? 1.5 : 1.2}
          heldItem={heldItem}
          isOnStrike={staff.isOnStrike}
          seed={isPlayer ? 'player' : (staff.id || role)}
        />
      </group>
      
      {isPlayer && stamina < 100 && (
        <Html position={[0.8, 1, 0]} center zIndexRange={[15, 30]}>
          <div className="flex flex-col items-center justify-end w-4 h-16 bg-black/60 rounded-full border-2 border-white/20 overflow-hidden shadow-2xl backdrop-blur-md">
            <div 
              className={`w-full transition-all duration-150 ${stamina < 20 ? 'bg-red-500 animate-pulse' : 'bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.5)]'}`}
              style={{ height: `${stamina}%` }}
            />
          </div>
        </Html>
      )}

      {isPlayer && heldItem && !isPaused && (() => {
        // 根据菜品品质选择对应底图（与客户需求气泡、菜单界面保持一致）
        const tierBg =
          heldItem === FoodType.DRINK || heldItem === FoodType.BURGER
            ? '/UI/pinzhikuang_01.png'
            : heldItem === FoodType.RAMEN || heldItem === FoodType.SUSHI || heldItem === FoodType.PIZZA
              ? '/UI/pinzhikuang_02.png'
              : '/UI/pinzhikuang_03.png';
        return (
          <Html position={[0, 4.8, 0]} center zIndexRange={[10, 30]}>
            <div className="flex flex-col items-center pointer-events-none gap-2 whitespace-nowrap">
              {/* 品质底图尺寸 124×109，内部菜品图标缩放与顾客头顶气泡一致(0.75) */}
              <div
                className="animate-bounce"
                style={{
                  width: 124,
                  height: 109,
                  backgroundImage: `url('${tierBg}')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div style={{ transform: 'scale(0.75)', marginTop: -4 }}>
                  {FOOD_ICONS[heldItem]}
                </div>
              </div>
              <div className="bg-red-600/90 text-white px-4 py-2 rounded-xl font-game text-xs border-2 border-white shadow-xl">
                [X] 丢弃
              </div>
            </div>
          </Html>
        );
      })()}

      {staff.isOnStrike && (
        <Html position={[0, 3.2, 0]} center zIndexRange={[1, 10]}>
          <div className="bg-red-600 p-3 rounded-full border-2 border-white animate-bounce shadow-xl">
            <CircleSlash className="text-white" size={24} />
          </div>
        </Html>
      )}

      {isChef && kitchen && !staff.isOnStrike && (
        <Html position={[0, 3.5, 0]} center zIndexRange={[5, 20]}>
          <div className="flex flex-col items-center pointer-events-none gap-2 whitespace-nowrap">
             {showInteractPrompt && kitchen.readyDish && (
               <div className="bg-orange-500 text-white px-4 py-2 rounded-xl font-game text-sm border-2 border-white shadow-xl animate-pulse mb-1">
                 [空格] 取餐
               </div>
             )}
            {kitchen.isCooking && !isPaused && (
              <div
                className="relative flex flex-col items-center justify-center"
                style={{
                  width: 168,
                  height: 103,
                  backgroundImage: "url('/UI/hud/zhizuozhong01.png')",
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <div className="flex items-center" style={{ marginTop: 4, marginLeft: -10 }}>
                  <span className="animate-pulse" style={{ transform: 'scale(0.55)' }}>{FOOD_ICONS[kitchen.currentDish!]}</span>
                  <span
                    style={{ fontSize: 16, fontFamily: "'汉仪正圆-35简', sans-serif", fontWeight: 800, letterSpacing: '0.05em', color: '#634331', marginLeft: -6 }}
                  >
                    制作中
                  </span>
                </div>
                <div className="w-20 h-2 bg-white/20 rounded-full overflow-hidden" style={{ marginTop: -10 }}>
                  <div className="h-full bg-orange-400" style={{ width: `${kitchen.progress * 100}%` }} />
                </div>
              </div>
            )}
            {kitchen.readyDish && !kitchen.isCooking && !isPaused && (
              <div
                className="relative animate-soft-bounce"
                style={{
                  width: 114,
                  height: 85,
                  backgroundImage: "url('/UI/hud/daiqu01.png')",
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                {/* 食物小图标：底图左侧（相对底图中线上移 6px，底图不动） */}
                <div
                  className="absolute"
                  style={{
                    top: 'calc(50% - 6px)',
                    left: 14,
                    transform: 'translateY(-50%) scale(0.5)',
                    transformOrigin: 'left center',
                  }}
                >
                  {FOOD_ICONS[kitchen.readyDish]}
                </div>
                {/* "待取"文字（相对底图中线上移 6px，底图不动） */}
                <div
                  className="absolute"
                  style={{
                    top: 'calc(50% - 6px)',
                    left: 56,
                    transform: 'translateY(-50%)',
                    fontSize: 16,
                    fontFamily: "'汉仪正圆-35简', sans-serif",
                    fontWeight: 800,
                    letterSpacing: '0.05em',
                    color: '#634331',
                    lineHeight: 1,
                  }}
                >
                  待取
                </div>
              </div>
            )}
          </div>
        </Html>
      )}

      <Html position={[0, -0.6, 0]} center zIndexRange={[1, 5]}>
        <div className="px-3 py-1 bg-black/40 rounded-lg text-[10px] text-white/80 font-game whitespace-nowrap">
          {staff.name}
        </div>
      </Html>
    </group>
  );
});

// ----------------------------------------------------------------------------
// 地板渲染
// ----------------------------------------------------------------------------
const FLOOR_TEXTURE_URL = '/textures/dibantietu03.png';
const FLOOR_SIZE = 100;
const FLOOR_TILE_SIZE = 4.8; // 每一块贴图覆盖 4.8x4.8 世界单位（放大 20%）
const CARPET_TEXTURE_URL = '/textures/ditan.png';
const RestaurantFloor = () => {
  const floorTex = useTexture(FLOOR_TEXTURE_URL);
  // 地板：四方连续平铺
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  const rep = FLOOR_SIZE / FLOOR_TILE_SIZE;
  floorTex.repeat.set(rep, rep);
  floorTex.anisotropy = 8;
  floorTex.colorSpace = THREE.SRGBColorSpace;
  floorTex.needsUpdate = true;

  // 地毯：单张图占满，不平铺（ClampToEdge + repeat=1）
  const carpetTex = useTexture(CARPET_TEXTURE_URL);
  carpetTex.wrapS = THREE.ClampToEdgeWrapping;
  carpetTex.wrapT = THREE.ClampToEdgeWrapping;
  carpetTex.repeat.set(1, 1);
  carpetTex.center.set(0.5, 0.5);
  carpetTex.anisotropy = 8;
  carpetTex.colorSpace = THREE.SRGBColorSpace;
  carpetTex.needsUpdate = true;

  return (
    <group>
      {/* 地板：四方连续贴图 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.01, 0]}>
        <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
        <meshStandardMaterial map={floorTex} roughness={0.85} metalness={0.05} />
      </mesh>

      {/* 地毯 1：单张 ditan.png 占满整个几何体，不平铺 */}
      <mesh rotation={[-Math.PI / 2, 0, 0.5]} position={[2, 0.02, 3]}>
        <planeGeometry args={[4, 4]} />
        <meshStandardMaterial map={carpetTex} transparent roughness={0.85} metalness={0.05} />
      </mesh>
      {/* 地毯 2：同样使用整张 ditan.png 占满，不平铺 */}
      <mesh rotation={[-Math.PI / 2, 0, -0.2]} position={[-4, 0.02, -2]}>
        <planeGeometry args={[3, 3]} />
        <meshStandardMaterial map={carpetTex} transparent roughness={0.85} metalness={0.05} />
      </mesh>
    </group>
  );
};

// ----------------------------------------------------------------------------
// 餐厅两侧墙壁 + 画框装饰
// ----------------------------------------------------------------------------
// 通用圆角盒：用 6 个略缩的 BoxGeometry + 略微的 edge bevel 做倒角
const RoundBox: React.FC<{ size: [number, number, number]; color: string; position?: [number, number, number]; rotation?: [number, number, number]; roughness?: number; metalness?: number; bevel?: number; }> = ({ size, color, position = [0, 0, 0], rotation = [0, 0, 0], roughness = 0.6, metalness = 0.1, bevel = 0.06 }) => {
  const [w, h, d] = size;
  // 主盒缩小一点点，用另一对略厚的 box 在边缘处做简单倒角效果（性能够用）
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w - bevel, h - bevel, d - bevel]} />
        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
      </mesh>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h - bevel * 2, d - bevel * 2]} />
        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
      </mesh>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w - bevel * 2, h, d - bevel * 2]} />
        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
      </mesh>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w - bevel * 2, h - bevel * 2, d]} />
        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
      </mesh>
    </group>
  );
};

// 拱形木窗：上半扇形窗格 + 下半 2×2 方格（参考深棕色复古木窗）
const ArchWindow: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; size?: [number, number]; frameColor?: string }> = ({ position, rotation = [0, 0, 0], size = [1.8, 2.6], frameColor = '#4A2F1C' }) => {
  const [w, h] = size;
  const archRadius = w / 2;
  const bottomH = h - archRadius; // 矩形部分高度
  const thickness = 0.12;          // 木框厚度（z 方向）
  const barW = 0.08;              // 木条宽度
  // 玻璃背景（淡天光色）
  const glassColor = '#B8D4E0';
  return (
    <group position={position} rotation={rotation}>
      {/* === 玻璃（浅色背光）=== */}
      {/* 矩形下半玻璃 */}
      <mesh position={[0, -archRadius / 2, 0]}>
        <planeGeometry args={[w - 0.12, bottomH - 0.1]} />
        <meshStandardMaterial color={glassColor} roughness={0.15} metalness={0.2} emissive={glassColor} emissiveIntensity={0.25} />
      </mesh>
      {/* 上半圆玻璃 */}
      <mesh position={[0, bottomH / 2, 0]}>
        <circleGeometry args={[archRadius - 0.08, 32, 0, Math.PI]} />
        <meshStandardMaterial color={glassColor} roughness={0.15} metalness={0.2} emissive={glassColor} emissiveIntensity={0.25} />
      </mesh>

      {/* === 下半矩形外框 === */}
      {/* 左竖框 */}
      <mesh castShadow position={[-w / 2, -archRadius / 2, thickness / 2]}>
        <boxGeometry args={[0.14, bottomH, thickness]} />
        <meshStandardMaterial color={frameColor} roughness={0.85} />
      </mesh>
      {/* 右竖框 */}
      <mesh castShadow position={[w / 2, -archRadius / 2, thickness / 2]}>
        <boxGeometry args={[0.14, bottomH, thickness]} />
        <meshStandardMaterial color={frameColor} roughness={0.85} />
      </mesh>
      {/* 下横框（窗台） */}
      <mesh castShadow position={[0, -h / 2, thickness / 2]}>
        <boxGeometry args={[w + 0.16, 0.22, thickness + 0.06]} />
        <meshStandardMaterial color={frameColor} roughness={0.85} />
      </mesh>
      {/* 中间横框（分隔拱与矩形的水平腰线） */}
      <mesh castShadow position={[0, bottomH / 2 - bottomH / 2, thickness / 2]}>
        <boxGeometry args={[w, 0.12, thickness]} />
        <meshStandardMaterial color={frameColor} roughness={0.85} />
      </mesh>
      {/* 矩形十字分隔：竖 */}
      <mesh position={[0, -archRadius / 2, thickness / 2 + 0.01]}>
        <boxGeometry args={[barW, bottomH - 0.1, thickness * 0.7]} />
        <meshStandardMaterial color={frameColor} roughness={0.85} />
      </mesh>
      {/* 矩形十字分隔：横 */}
      <mesh position={[0, -archRadius / 2, thickness / 2 + 0.01]}>
        <boxGeometry args={[w - 0.14, barW, thickness * 0.7]} />
        <meshStandardMaterial color={frameColor} roughness={0.85} />
      </mesh>

      {/* === 上半拱形外框（用多个小段组合近似半圆）=== */}
      {Array.from({ length: 14 }).map((_, i) => {
        const a1 = Math.PI * (i / 14);
        const a2 = Math.PI * ((i + 1) / 14);
        const ma = (a1 + a2) / 2;
        const r = archRadius;
        const segLen = (Math.PI * r) / 14 + 0.02;
        return (
          <mesh key={`arch-${i}`} castShadow position={[Math.cos(ma) * r, bottomH / 2 + Math.sin(ma) * r, thickness / 2]} rotation={[0, 0, ma - Math.PI / 2]}>
            <boxGeometry args={[0.14, segLen, thickness]} />
            <meshStandardMaterial color={frameColor} roughness={0.85} />
          </mesh>
        );
      })}

      {/* 拱形内辐射木条（6 根，从中心向外） */}
      {[0.15, 0.37, 0.5, 0.63, 0.85].map((t, i) => {
        const angle = Math.PI * t;
        const r = archRadius - 0.1;
        const len = r;
        const cx = Math.cos(angle) * (r / 2);
        const cy = bottomH / 2 + Math.sin(angle) * (r / 2);
        return (
          <mesh key={`ray-${i}`} position={[cx, cy, thickness / 2 + 0.005]} rotation={[0, 0, angle - Math.PI / 2]}>
            <boxGeometry args={[barW, len, thickness * 0.6]} />
            <meshStandardMaterial color={frameColor} roughness={0.85} />
          </mesh>
        );
      })}
      {/* 中心圆扇形顶点装饰 */}
      <mesh position={[0, bottomH / 2, thickness / 2 + 0.02]}>
        <cylinderGeometry args={[0.12, 0.12, thickness * 0.8, 18]} />
        <meshStandardMaterial color={frameColor} roughness={0.8} />
      </mesh>

      {/* 窗台下方托板 */}
      <mesh castShadow position={[0, -h / 2 - 0.12, thickness / 2 + 0.06]}>
        <boxGeometry args={[w + 0.3, 0.1, thickness + 0.18]} />
        <meshStandardMaterial color="#3A2414" roughness={0.85} />
      </mesh>
    </group>
  );
};

// 画框：外框(金色倒角) + 内部装饰画（四个色块+圆）
const PictureFrame: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; size?: [number, number]; palette?: [string, string, string, string]; }> = ({ position, rotation = [0, 0, 0], size = [1.8, 1.3], palette = ['#E07A5F', '#81B29A', '#F2CC8F', '#3D405B'] }) => {
  const [fw, fh] = size;
  const frameT = 0.12;
  const depth = 0.08;
  return (
    <group position={position} rotation={rotation}>
      {/* 外框（金色磨砂）*/}
      <mesh castShadow>
        <boxGeometry args={[fw + frameT * 2, fh + frameT * 2, depth]} />
        <meshStandardMaterial color="#C0926E" roughness={0.45} metalness={0.6} />
      </mesh>
      {/* 内画面底色 */}
      <mesh position={[0, 0, depth * 0.55]}>
        <planeGeometry args={[fw, fh]} />
        <meshStandardMaterial color="#FFF6E0" roughness={0.8} />
      </mesh>
      {/* 抽象装饰色块 */}
      <mesh position={[-fw * 0.22, fh * 0.18, depth * 0.6]}>
        <circleGeometry args={[Math.min(fw, fh) * 0.22, 28]} />
        <meshStandardMaterial color={palette[0]} roughness={0.8} />
      </mesh>
      <mesh position={[fw * 0.18, -fh * 0.15, depth * 0.6]}>
        <planeGeometry args={[fw * 0.45, fh * 0.35]} />
        <meshStandardMaterial color={palette[1]} roughness={0.8} />
      </mesh>
      <mesh position={[fw * 0.28, fh * 0.22, depth * 0.6]} rotation={[0, 0, Math.PI / 5]}>
        <planeGeometry args={[fw * 0.28, fh * 0.28]} />
        <meshStandardMaterial color={palette[2]} roughness={0.8} />
      </mesh>
      <mesh position={[-fw * 0.25, -fh * 0.2, depth * 0.6]}>
        <circleGeometry args={[Math.min(fw, fh) * 0.12, 20]} />
        <meshStandardMaterial color={palette[3]} roughness={0.8} />
      </mesh>
    </group>
  );
};

// 盆栽：花盆(倒角梯形) + 绿叶球
const Potted: React.FC<{ position: [number, number, number]; scale?: number; leafColor?: string }> = ({ position, scale = 1, leafColor = '#4F8C6F' }) => (
  <group position={position} scale={scale}>
    {/* 花盆 */}
    <mesh castShadow receiveShadow position={[0, 0.25, 0]}>
      <cylinderGeometry args={[0.32, 0.22, 0.5, 20]} />
      <meshStandardMaterial color="#A9613A" roughness={0.85} />
    </mesh>
    {/* 土 */}
    <mesh position={[0, 0.51, 0]}>
      <cylinderGeometry args={[0.3, 0.3, 0.04, 20]} />
      <meshStandardMaterial color="#4A2F1C" roughness={1} />
    </mesh>
    {/* 叶球：多个不同大小球体聚合 */}
    <mesh castShadow position={[0, 0.9, 0]}>
      <sphereGeometry args={[0.42, 20, 16]} />
      <meshStandardMaterial color={leafColor} roughness={0.85} />
    </mesh>
    <mesh castShadow position={[0.2, 1.15, 0.05]}>
      <sphereGeometry args={[0.22, 16, 14]} />
      <meshStandardMaterial color={leafColor} roughness={0.85} />
    </mesh>
    <mesh castShadow position={[-0.18, 1.1, -0.08]}>
      <sphereGeometry args={[0.2, 16, 14]} />
      <meshStandardMaterial color="#6DA982" roughness={0.85} />
    </mesh>
  </group>
);

// 置物架：三层木架 + 几个小装饰盒
const Shelf: React.FC<{ position: [number, number, number]; rotation?: [number, number, number] }> = ({ position, rotation = [0, 0, 0] }) => (
  <group position={position} rotation={rotation}>
    {/* 侧柱 */}
    <RoundBox size={[0.08, 2.2, 0.5]} position={[-0.7, 1.1, 0]} color="#7A4E35" roughness={0.75} />
    <RoundBox size={[0.08, 2.2, 0.5]} position={[0.7, 1.1, 0]} color="#7A4E35" roughness={0.75} />
    {/* 搁板 3 层 */}
    {[0.45, 1.1, 1.75].map((y, i) => (
      <RoundBox key={i} size={[1.55, 0.06, 0.5]} position={[0, y, 0]} color="#8B5A3C" roughness={0.7} />
    ))}
    {/* 饰物：小书+盒+小花瓶 */}
    <RoundBox size={[0.25, 0.28, 0.18]} position={[-0.45, 0.62, 0]} color="#D9A86C" />
    <RoundBox size={[0.2, 0.2, 0.2]} position={[-0.1, 0.58, 0]} color="#E07A5F" />
    <mesh position={[0.35, 0.65, 0]} castShadow>
      <cylinderGeometry args={[0.08, 0.1, 0.3, 16]} />
      <meshStandardMaterial color="#81B29A" roughness={0.6} />
    </mesh>
    {/* 中层 */}
    <RoundBox size={[0.3, 0.3, 0.2]} position={[-0.3, 1.27, 0]} color="#3D405B" />
    <mesh position={[0.25, 1.32, 0]} castShadow>
      <sphereGeometry args={[0.18, 18, 14]} />
      <meshStandardMaterial color="#F2CC8F" roughness={0.6} />
    </mesh>
    {/* 上层 */}
    <mesh position={[0, 1.95, 0]} castShadow>
      <cylinderGeometry args={[0.15, 0.18, 0.35, 20]} />
      <meshStandardMaterial color="#C0926E" roughness={0.5} metalness={0.4} />
    </mesh>
  </group>
);

// 落地花瓶
const FloorVase: React.FC<{ position: [number, number, number]; color?: string }> = ({ position, color = '#B07A52' }) => (
  <group position={position}>
    <mesh castShadow position={[0, 0.35, 0]}>
      <cylinderGeometry args={[0.18, 0.3, 0.7, 24]} />
      <meshStandardMaterial color={color} roughness={0.55} metalness={0.25} />
    </mesh>
    <mesh castShadow position={[0, 0.78, 0]}>
      <cylinderGeometry args={[0.22, 0.18, 0.2, 24]} />
      <meshStandardMaterial color={color} roughness={0.55} metalness={0.25} />
    </mesh>
    {/* 花枝 */}
    <mesh position={[0, 1.1, 0]}>
      <cylinderGeometry args={[0.02, 0.02, 0.6, 8]} />
      <meshStandardMaterial color="#4A2F1C" roughness={1} />
    </mesh>
    <mesh position={[0.08, 1.35, 0.04]} castShadow>
      <sphereGeometry args={[0.1, 14, 10]} />
      <meshStandardMaterial color="#E07A5F" roughness={0.7} />
    </mesh>
    <mesh position={[-0.1, 1.4, -0.05]} castShadow>
      <sphereGeometry args={[0.09, 14, 10]} />
      <meshStandardMaterial color="#F2CC8F" roughness={0.7} />
    </mesh>
  </group>
);

// 沙发（长方形靠背 + 扶手 + 坐垫，均有倒角）
const Sofa: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; color?: string }> = ({ position, rotation = [0, 0, 0], color = '#7D4E3C' }) => (
  <group position={position} rotation={rotation}>
    {/* 坐垫 */}
    <RoundBox size={[2.2, 0.35, 0.9]} position={[0, 0.45, 0]} color={color} roughness={0.85} bevel={0.1} />
    {/* 靠背 */}
    <RoundBox size={[2.2, 0.7, 0.25]} position={[0, 0.9, -0.4]} color={color} roughness={0.85} bevel={0.08} />
    {/* 扶手左/右 */}
    <RoundBox size={[0.25, 0.55, 0.95]} position={[-1.1, 0.6, 0]} color={color} roughness={0.85} bevel={0.08} />
    <RoundBox size={[0.25, 0.55, 0.95]} position={[1.1, 0.6, 0]} color={color} roughness={0.85} bevel={0.08} />
    {/* 坐垫上的两块靠枕 */}
    <RoundBox size={[0.55, 0.18, 0.55]} position={[-0.55, 0.72, 0.05]} color="#E2B79A" roughness={0.9} bevel={0.08} />
    <RoundBox size={[0.55, 0.18, 0.55]} position={[0.55, 0.72, 0.05]} color="#C0926E" roughness={0.9} bevel={0.08} />
  </group>
);

// 微波炉
const Microwave: React.FC<{ position: [number, number, number]; rotation?: [number, number, number] }> = ({ position, rotation = [0, 0, 0] }) => (
  <group position={position} rotation={rotation}>
    <RoundBox size={[0.9, 0.55, 0.55]} color="#CFCFD1" roughness={0.35} metalness={0.6} bevel={0.05} />
    {/* 玻璃门 */}
    <mesh position={[-0.1, 0, 0.28]}>
      <planeGeometry args={[0.55, 0.38]} />
      <meshStandardMaterial color="#1E1E22" roughness={0.2} metalness={0.8} />
    </mesh>
    {/* 控制面板 */}
    <mesh position={[0.3, 0, 0.28]}>
      <planeGeometry args={[0.2, 0.38]} />
      <meshStandardMaterial color="#2D2D2D" roughness={0.4} metalness={0.5} />
    </mesh>
    <mesh position={[0.3, 0.1, 0.29]}>
      <circleGeometry args={[0.04, 16]} />
      <meshStandardMaterial color="#E07A5F" emissive="#E07A5F" emissiveIntensity={0.4} />
    </mesh>
  </group>
);

// 炒锅
const Pot: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {/* 锅身 */}
    <mesh castShadow>
      <cylinderGeometry args={[0.28, 0.22, 0.2, 28]} />
      <meshStandardMaterial color="#3A3A3A" roughness={0.4} metalness={0.7} />
    </mesh>
    {/* 锅内 */}
    <mesh position={[0, 0.08, 0]}>
      <cylinderGeometry args={[0.24, 0.24, 0.02, 28]} />
      <meshStandardMaterial color="#BD6A2C" roughness={0.9} />
    </mesh>
    {/* 手柄 */}
    <mesh position={[0.38, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.03, 0.03, 0.28, 10]} />
      <meshStandardMaterial color="#2D2D2D" roughness={0.5} />
    </mesh>
  </group>
);

// 菜板 + 小刀
const CuttingBoard: React.FC<{ position: [number, number, number]; rotation?: [number, number, number] }> = ({ position, rotation = [0, 0, 0] }) => (
  <group position={position} rotation={rotation}>
    <RoundBox size={[0.7, 0.06, 0.45]} color="#D9A86C" roughness={0.75} bevel={0.04} />
    {/* 小刀把 */}
    <mesh position={[0.15, 0.06, 0.1]} rotation={[0, 0.3, 0]}>
      <boxGeometry args={[0.22, 0.02, 0.03]} />
      <meshStandardMaterial color="#B8B8BC" roughness={0.3} metalness={0.85} />
    </mesh>
    <mesh position={[0.3, 0.06, 0.14]} rotation={[0, 0.3, 0]}>
      <boxGeometry args={[0.08, 0.03, 0.04]} />
      <meshStandardMaterial color="#3D405B" roughness={0.6} />
    </mesh>
    {/* 几块装饰菜 */}
    <mesh position={[-0.12, 0.05, -0.05]}>
      <boxGeometry args={[0.06, 0.02, 0.06]} />
      <meshStandardMaterial color="#E07A5F" roughness={0.85} />
    </mesh>
    <mesh position={[-0.02, 0.05, 0.05]}>
      <boxGeometry args={[0.06, 0.02, 0.06]} />
      <meshStandardMaterial color="#81B29A" roughness={0.85} />
    </mesh>
    <mesh position={[-0.2, 0.05, 0.1]}>
      <boxGeometry args={[0.06, 0.02, 0.06]} />
      <meshStandardMaterial color="#F2CC8F" roughness={0.85} />
    </mesh>
  </group>
);

// 双开门冰箱（两扇门 + 冷藏/冷冻分区 + 把手 + 品牌牌）
const Fridge: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; color?: string }> = ({ position, rotation = [0, 0, 0], color = '#E8E4DC' }) => (
  <group position={position} rotation={rotation}>
    {/* 冰箱主体 */}
    <RoundBox size={[1.6, 2.4, 0.85]} position={[0, 1.2, 0]} color={color} roughness={0.35} metalness={0.55} bevel={0.06} />
    {/* 左门 */}
    <mesh position={[-0.4, 1.6, 0.43]} castShadow>
      <boxGeometry args={[0.74, 1.3, 0.03]} />
      <meshStandardMaterial color="#F5F1EA" roughness={0.3} metalness={0.6} />
    </mesh>
    {/* 右门 */}
    <mesh position={[0.4, 1.6, 0.43]} castShadow>
      <boxGeometry args={[0.74, 1.3, 0.03]} />
      <meshStandardMaterial color="#F5F1EA" roughness={0.3} metalness={0.6} />
    </mesh>
    {/* 门缝 */}
    <mesh position={[0, 1.6, 0.445]}>
      <boxGeometry args={[0.02, 1.3, 0.01]} />
      <meshStandardMaterial color="#8A8070" roughness={0.6} />
    </mesh>
    {/* 冷冻下层门 */}
    <mesh position={[0, 0.55, 0.43]} castShadow>
      <boxGeometry args={[1.5, 0.85, 0.03]} />
      <meshStandardMaterial color="#E5DFD3" roughness={0.35} metalness={0.55} />
    </mesh>
    {/* 上方左右门把手 */}
    <mesh position={[-0.1, 1.65, 0.48]} castShadow>
      <boxGeometry args={[0.04, 0.7, 0.04]} />
      <meshStandardMaterial color="#4A4A4A" roughness={0.4} metalness={0.8} />
    </mesh>
    <mesh position={[0.1, 1.65, 0.48]} castShadow>
      <boxGeometry args={[0.04, 0.7, 0.04]} />
      <meshStandardMaterial color="#4A4A4A" roughness={0.4} metalness={0.8} />
    </mesh>
    {/* 下门把手 */}
    <mesh position={[0, 0.75, 0.48]} castShadow>
      <boxGeometry args={[0.6, 0.06, 0.04]} />
      <meshStandardMaterial color="#4A4A4A" roughness={0.4} metalness={0.8} />
    </mesh>
    {/* 顶部品牌牌 */}
    <mesh position={[0, 2.32, 0.435]}>
      <planeGeometry args={[0.4, 0.08]} />
      <meshStandardMaterial color="#3D405B" roughness={0.6} />
    </mesh>
  </group>
);

// 平底锅（带长柄）
const FryPan: React.FC<{ position: [number, number, number]; rotation?: [number, number, number] }> = ({ position, rotation = [0, 0, 0] }) => (
  <group position={position} rotation={rotation}>
    {/* 锅体 */}
    <mesh castShadow>
      <cylinderGeometry args={[0.32, 0.28, 0.08, 28]} />
      <meshStandardMaterial color="#1E1E22" roughness={0.35} metalness={0.8} />
    </mesh>
    {/* 锅内 */}
    <mesh position={[0, 0.045, 0]}>
      <cylinderGeometry args={[0.28, 0.28, 0.01, 28]} />
      <meshStandardMaterial color="#2D2D2D" roughness={0.6} metalness={0.5} />
    </mesh>
    {/* 长柄 */}
    <mesh position={[0.55, 0, 0]} castShadow>
      <boxGeometry args={[0.5, 0.05, 0.07]} />
      <meshStandardMaterial color="#4A2F1C" roughness={0.8} />
    </mesh>
    {/* 柄末端挂孔 */}
    <mesh position={[0.78, 0, 0]}>
      <boxGeometry args={[0.04, 0.04, 0.05]} />
      <meshStandardMaterial color="#2D2D2D" roughness={0.5} />
    </mesh>
  </group>
);

// 高压锅（胖圆柱 + 顶部压力阀 + 双耳把手）
const PressureCooker: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {/* 主锅体 */}
    <mesh castShadow>
      <cylinderGeometry args={[0.3, 0.3, 0.42, 28]} />
      <meshStandardMaterial color="#BFC3C7" roughness={0.3} metalness={0.85} />
    </mesh>
    {/* 锅盖 */}
    <mesh castShadow position={[0, 0.25, 0]}>
      <cylinderGeometry args={[0.31, 0.31, 0.08, 28]} />
      <meshStandardMaterial color="#CFD3D7" roughness={0.3} metalness={0.85} />
    </mesh>
    {/* 压力阀 */}
    <mesh castShadow position={[0, 0.35, 0]}>
      <cylinderGeometry args={[0.04, 0.04, 0.1, 16]} />
      <meshStandardMaterial color="#1E1E22" roughness={0.4} metalness={0.7} />
    </mesh>
    {/* 顶部小球阀 */}
    <mesh position={[0.1, 0.33, 0]}>
      <sphereGeometry args={[0.04, 16, 12]} />
      <meshStandardMaterial color="#E07A5F" roughness={0.5} />
    </mesh>
    {/* 左耳 */}
    <mesh position={[-0.38, 0.08, 0]} castShadow>
      <boxGeometry args={[0.16, 0.08, 0.22]} />
      <meshStandardMaterial color="#2D2D2D" roughness={0.5} />
    </mesh>
    {/* 右耳 */}
    <mesh position={[0.38, 0.08, 0]} castShadow>
      <boxGeometry args={[0.16, 0.08, 0.22]} />
      <meshStandardMaterial color="#2D2D2D" roughness={0.5} />
    </mesh>
  </group>
);

// 白菜（绿色球 + 叶片纹理）
const Cabbage: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    <mesh castShadow>
      <sphereGeometry args={[0.18, 18, 14]} />
      <meshStandardMaterial color="#C5DCAE" roughness={0.9} />
    </mesh>
    <mesh castShadow position={[0, 0.03, 0.08]}>
      <sphereGeometry args={[0.14, 16, 12]} />
      <meshStandardMaterial color="#9DBF7F" roughness={0.9} />
    </mesh>
    <mesh castShadow position={[0.06, 0.05, -0.08]}>
      <sphereGeometry args={[0.12, 14, 10]} />
      <meshStandardMaterial color="#B5D299" roughness={0.9} />
    </mesh>
    {/* 白菜梗 */}
    <mesh position={[0, -0.12, 0]}>
      <cylinderGeometry args={[0.08, 0.06, 0.04, 12]} />
      <meshStandardMaterial color="#F5F1E3" roughness={1} />
    </mesh>
  </group>
);

// 西红柿（红色球 + 绿色顶蒂）
const Tomato: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    <mesh castShadow>
      <sphereGeometry args={[0.14, 18, 14]} />
      <meshStandardMaterial color="#D83A3A" roughness={0.45} />
    </mesh>
    {/* 绿蒂中心 */}
    <mesh position={[0, 0.12, 0]}>
      <cylinderGeometry args={[0.04, 0.04, 0.03, 10]} />
      <meshStandardMaterial color="#4F8C6F" roughness={0.9} />
    </mesh>
    {/* 4 片叶 */}
    {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((r, i) => (
      <mesh key={i} position={[Math.cos(r) * 0.06, 0.12, Math.sin(r) * 0.06]} rotation={[0, r, 0.4]}>
        <boxGeometry args={[0.08, 0.015, 0.04]} />
        <meshStandardMaterial color="#4F8C6F" roughness={0.9} />
      </mesh>
    ))}
  </group>
);

// 鸡肉（生肉块：长方体+粉色主色，顶部浅色脂肪纹理）
const Chicken: React.FC<{ position: [number, number, number]; rotation?: [number, number, number] }> = ({ position, rotation = [0, 0, 0] }) => (
  <group position={position} rotation={rotation}>
    <RoundBox size={[0.4, 0.14, 0.28]} color="#F2B7A6" roughness={0.85} bevel={0.04} />
    {/* 脂肪条 */}
    <mesh position={[0, 0.075, 0]}>
      <boxGeometry args={[0.32, 0.01, 0.22]} />
      <meshStandardMaterial color="#FFE0D3" roughness={0.9} />
    </mesh>
    {/* 装饰小块 */}
    <mesh position={[0.08, 0.08, 0.03]}>
      <boxGeometry args={[0.06, 0.01, 0.06]} />
      <meshStandardMaterial color="#F2CC8F" roughness={0.9} />
    </mesh>
  </group>
);

// 壁挂式橱柜（上方吊柜：长条矩形，带多扇门缝）
const WallCabinet: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; width?: number; doorCount?: number; color?: string }> = ({ position, rotation = [0, 0, 0], width = 5.5, doorCount = 4, color = '#A06A48' }) => {
  const doorW = (width - 0.1) / doorCount;
  return (
    <group position={position} rotation={rotation}>
      {/* 柜体 */}
      <RoundBox size={[width, 0.85, 0.35]} color={color} roughness={0.75} bevel={0.04} />
      {/* 门板 */}
      {Array.from({ length: doorCount }).map((_, i) => (
        <mesh key={i} position={[-width / 2 + doorW / 2 + i * doorW + i * 0.005, 0, 0.18]} castShadow>
          <boxGeometry args={[doorW - 0.03, 0.78, 0.03]} />
          <meshStandardMaterial color="#B97B56" roughness={0.65} metalness={0.15} />
        </mesh>
      ))}
      {/* 把手 */}
      {Array.from({ length: doorCount }).map((_, i) => (
        <mesh key={`h${i}`} position={[-width / 2 + doorW / 2 + i * doorW + i * 0.005 + doorW / 2 - 0.07, -0.05, 0.21]}>
          <boxGeometry args={[0.04, 0.08, 0.02]} />
          <meshStandardMaterial color="#3D405B" roughness={0.4} metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
};

// 碗架：三层横杆 + 立杆 + 堆叠碗+盘
const DishRack: React.FC<{ position: [number, number, number]; rotation?: [number, number, number] }> = ({ position, rotation = [0, 0, 0] }) => (
  <group position={position} rotation={rotation}>
    {/* 支架 */}
    <RoundBox size={[0.08, 1.6, 0.35]} position={[-0.6, 0.8, 0]} color="#CFCFD1" roughness={0.35} metalness={0.7} bevel={0.02} />
    <RoundBox size={[0.08, 1.6, 0.35]} position={[0.6, 0.8, 0]} color="#CFCFD1" roughness={0.35} metalness={0.7} bevel={0.02} />
    {/* 三层横板 */}
    {[0.5, 1.0, 1.5].map((y, i) => (
      <RoundBox key={i} size={[1.3, 0.04, 0.38]} position={[0, y, 0]} color="#CFCFD1" roughness={0.4} metalness={0.65} bevel={0.02} />
    ))}
    {/* 碗（堆 3 个） */}
    <mesh position={[-0.35, 0.58, 0]} castShadow>
      <cylinderGeometry args={[0.13, 0.1, 0.06, 20]} />
      <meshStandardMaterial color="#F5F1EA" roughness={0.55} />
    </mesh>
    <mesh position={[-0.35, 0.64, 0]} castShadow>
      <cylinderGeometry args={[0.14, 0.1, 0.06, 20]} />
      <meshStandardMaterial color="#E07A5F" roughness={0.55} />
    </mesh>
    <mesh position={[-0.35, 0.7, 0]} castShadow>
      <cylinderGeometry args={[0.13, 0.1, 0.06, 20]} />
      <meshStandardMaterial color="#F5F1EA" roughness={0.55} />
    </mesh>
    {/* 盘（立） */}
    <mesh position={[0.2, 0.7, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.18, 0.18, 0.02, 24]} />
      <meshStandardMaterial color="#3D405B" roughness={0.5} />
    </mesh>
    <mesh position={[0.32, 0.7, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.18, 0.18, 0.02, 24]} />
      <meshStandardMaterial color="#F2CC8F" roughness={0.5} />
    </mesh>
    {/* 中层：小锅 */}
    <mesh position={[0.2, 1.08, 0]} castShadow>
      <cylinderGeometry args={[0.12, 0.1, 0.1, 18]} />
      <meshStandardMaterial color="#2D2D2D" roughness={0.4} metalness={0.8} />
    </mesh>
    {/* 上层：几个杯子 */}
    <mesh position={[-0.3, 1.66, 0]} castShadow>
      <cylinderGeometry args={[0.06, 0.05, 0.14, 16]} />
      <meshStandardMaterial color="#81B29A" roughness={0.55} />
    </mesh>
    <mesh position={[-0.1, 1.66, 0]} castShadow>
      <cylinderGeometry args={[0.06, 0.05, 0.14, 16]} />
      <meshStandardMaterial color="#E07A5F" roughness={0.55} />
    </mesh>
    <mesh position={[0.1, 1.66, 0]} castShadow>
      <cylinderGeometry args={[0.06, 0.05, 0.14, 16]} />
      <meshStandardMaterial color="#F2CC8F" roughness={0.55} />
    </mesh>
  </group>
);

// 厨具架：横杆 + 悬挂锅铲/漏勺/夹子
const UtensilRack: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; width?: number }> = ({ position, rotation = [0, 0, 0], width = 2.2 }) => (
  <group position={position} rotation={rotation}>
    {/* 横杆 */}
    <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.025, 0.025, width, 14]} />
      <meshStandardMaterial color="#4A4A4A" roughness={0.4} metalness={0.85} />
    </mesh>
    {/* 左右挂钩固定块 */}
    <mesh position={[-width / 2, 0.05, 0]}>
      <boxGeometry args={[0.08, 0.12, 0.1]} />
      <meshStandardMaterial color="#4A4A4A" roughness={0.5} metalness={0.7} />
    </mesh>
    <mesh position={[width / 2, 0.05, 0]}>
      <boxGeometry args={[0.08, 0.12, 0.1]} />
      <meshStandardMaterial color="#4A4A4A" roughness={0.5} metalness={0.7} />
    </mesh>
    {/* 悬挂工具 1：锅铲 */}
    <group position={[-0.7, -0.3, 0.02]}>
      <mesh>
        <cylinderGeometry args={[0.015, 0.015, 0.45, 10]} />
        <meshStandardMaterial color="#4A2F1C" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.26, 0]}>
        <boxGeometry args={[0.14, 0.1, 0.015]} />
        <meshStandardMaterial color="#1E1E22" roughness={0.45} metalness={0.8} />
      </mesh>
    </group>
    {/* 悬挂工具 2：漏勺 */}
    <group position={[-0.2, -0.3, 0.02]}>
      <mesh>
        <cylinderGeometry args={[0.015, 0.015, 0.45, 10]} />
        <meshStandardMaterial color="#4A2F1C" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.28, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.03, 18]} />
        <meshStandardMaterial color="#CFCFD1" roughness={0.35} metalness={0.85} />
      </mesh>
    </group>
    {/* 悬挂工具 3：夹子 */}
    <group position={[0.3, -0.3, 0.02]}>
      <mesh>
        <cylinderGeometry args={[0.015, 0.015, 0.4, 10]} />
        <meshStandardMaterial color="#E07A5F" roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.22, 0]} rotation={[0, 0, 0.15]}>
        <boxGeometry args={[0.025, 0.16, 0.015]} />
        <meshStandardMaterial color="#CFCFD1" roughness={0.4} metalness={0.8} />
      </mesh>
      <mesh position={[0.01, -0.22, 0]} rotation={[0, 0, -0.15]}>
        <boxGeometry args={[0.025, 0.16, 0.015]} />
        <meshStandardMaterial color="#CFCFD1" roughness={0.4} metalness={0.8} />
      </mesh>
    </group>
    {/* 悬挂工具 4：勺 */}
    <group position={[0.75, -0.3, 0.02]}>
      <mesh>
        <cylinderGeometry args={[0.015, 0.015, 0.45, 10]} />
        <meshStandardMaterial color="#4A2F1C" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.26, 0]}>
        <sphereGeometry args={[0.07, 14, 10]} />
        <meshStandardMaterial color="#CFCFD1" roughness={0.35} metalness={0.85} />
      </mesh>
    </group>
  </group>
);

// 落地橱柜（餐厅后墙边的下柜，顶上可以摆食材，下方有门）
const BaseCabinet: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; width?: number; doorCount?: number; color?: string }> = ({ position, rotation = [0, 0, 0], width = 4, doorCount = 3, color = '#8B5A3C' }) => {
  const doorW = (width - 0.1) / doorCount;
  return (
    <group position={position} rotation={rotation}>
      {/* 柜体 */}
      <RoundBox size={[width, 0.9, 0.55]} position={[0, 0.45, 0]} color={color} roughness={0.8} bevel={0.04} />
      {/* 台面 */}
      <RoundBox size={[width + 0.1, 0.06, 0.62]} position={[0, 0.93, 0]} color="#D9D2C2" roughness={0.3} metalness={0.4} bevel={0.02} />
      {/* 门 */}
      {Array.from({ length: doorCount }).map((_, i) => (
        <mesh key={i} position={[-width / 2 + doorW / 2 + i * doorW + i * 0.005, 0.45, 0.28]} castShadow>
          <boxGeometry args={[doorW - 0.03, 0.8, 0.03]} />
          <meshStandardMaterial color="#A06A48" roughness={0.65} metalness={0.1} />
        </mesh>
      ))}
      {/* 把手 */}
      {Array.from({ length: doorCount }).map((_, i) => (
        <mesh key={`h${i}`} position={[-width / 2 + doorW / 2 + i * doorW + i * 0.005, 0.45, 0.31]}>
          <boxGeometry args={[0.06, 0.06, 0.02]} />
          <meshStandardMaterial color="#3D405B" roughness={0.4} metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
};

// 左右墙壁 + 挂画 + 后墙（带后厨门）
const RoomWalls = () => {
  const WALL_X = 13; // 左右墙距离中心
  const WALL_H = 6;
  const WALL_LEN = 22; // 沿 z 方向长度
  const WALL_Z = 1;    // 墙中心 z 偏移（让墙覆盖厨师到玩家区域）
  const wallMat = { color: '#B89176', roughness: 0.88, metalness: 0.02 };

  // 后墙参数
  const BACK_Z = -10;                 // 后墙所在 z 位置（在厨师柜台 z=-6.9 后方 3.1m）
  const DOOR_X_LEFT = 10.4;           // 门洞左边界（缩成单人通过的门，宽 1.2m）
  const DOOR_X_RIGHT = 11.6;          // 门洞右边界
  const DOOR_H = 3.2;                 // 门洞高度
  const DOOR_FRAME_COLOR = '#452116'; // 后厨门框颜色（深咖啡色）
  // 左段长度：从 -WALL_X 到 DOOR_X_LEFT
  const backLeftLen = DOOR_X_LEFT - (-WALL_X); // 21.5
  const backLeftCenter = (-WALL_X + DOOR_X_LEFT) / 2; // -2.25
  // 右段长度：从 DOOR_X_RIGHT 到 +WALL_X
  const backRightLen = WALL_X - DOOR_X_RIGHT; // 1
  const backRightCenter = (DOOR_X_RIGHT + WALL_X) / 2; // 12.5
  // 门顶梁
  const lintelLen = DOOR_X_RIGHT - DOOR_X_LEFT; // 3.5
  const lintelCenter = (DOOR_X_LEFT + DOOR_X_RIGHT) / 2; // 10.25
  const lintelH = WALL_H - DOOR_H; // 2.8
  const lintelY = DOOR_H + lintelH / 2; // 4.6

  return (
    <group>
      {/* 左墙 */}
      <mesh position={[-WALL_X, WALL_H / 2, WALL_Z]} receiveShadow>
        <boxGeometry args={[0.3, WALL_H, WALL_LEN]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      {/* 左墙踢脚线 */}
      <mesh position={[-WALL_X + 0.17, 0.18, WALL_Z]} castShadow>
        <boxGeometry args={[0.06, 0.36, WALL_LEN]} />
        <meshStandardMaterial color="#6B4A35" roughness={0.7} />
      </mesh>
      {/* 左墙画框（两幅，朝向场景中心=+x） */}
      <PictureFrame position={[-WALL_X + 0.16, 2.4, -4]} rotation={[0, Math.PI / 2, 0]} size={[1.9, 1.4]} palette={['#E07A5F', '#81B29A', '#F2CC8F', '#3D405B']} />
      <PictureFrame position={[-WALL_X + 0.16, 2.4, 4]} rotation={[0, Math.PI / 2, 0]} size={[1.9, 1.4]} palette={['#F2CC8F', '#E07A5F', '#4F8C6F', '#B07A52']} />
      {/* 左墙拱形木窗（位于两幅画之间 z=0） */}
      <ArchWindow position={[-WALL_X + 0.18, 2.9, 0]} rotation={[0, Math.PI / 2, 0]} size={[1.8, 2.8]} />

      {/* 右墙 */}
      <mesh position={[WALL_X, WALL_H / 2, WALL_Z]} receiveShadow>
        <boxGeometry args={[0.3, WALL_H, WALL_LEN]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      <mesh position={[WALL_X - 0.17, 0.18, WALL_Z]} castShadow>
        <boxGeometry args={[0.06, 0.36, WALL_LEN]} />
        <meshStandardMaterial color="#6B4A35" roughness={0.7} />
      </mesh>
      {/* 右墙画框（两幅，朝向-x） */}
      <PictureFrame position={[WALL_X - 0.16, 2.4, -4]} rotation={[0, -Math.PI / 2, 0]} size={[1.9, 1.4]} palette={['#81B29A', '#E07A5F', '#C0926E', '#3D405B']} />
      <PictureFrame position={[WALL_X - 0.16, 2.4, 4]} rotation={[0, -Math.PI / 2, 0]} size={[1.9, 1.4]} palette={['#3D405B', '#F2CC8F', '#E07A5F', '#4F8C6F']} />
      {/* 右墙拱形木窗（位于两幅画之间 z=0） */}
      <ArchWindow position={[WALL_X - 0.18, 2.9, 0]} rotation={[0, -Math.PI / 2, 0]} size={[1.8, 2.8]} />

      {/* === 后墙：带后厨门洞（右侧），不挂画 === */}
      {/* 后墙左段（从左墙到门洞左沿） */}
      <mesh position={[backLeftCenter, WALL_H / 2, BACK_Z]} receiveShadow>
        <boxGeometry args={[backLeftLen, WALL_H, 0.3]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      {/* 后墙左段踢脚线 */}
      <mesh position={[backLeftCenter, 0.18, BACK_Z + 0.17]} castShadow>
        <boxGeometry args={[backLeftLen, 0.36, 0.06]} />
        <meshStandardMaterial color="#6B4A35" roughness={0.7} />
      </mesh>
      {/* 后墙右段（门洞右侧到右墙） */}
      <mesh position={[backRightCenter, WALL_H / 2, BACK_Z]} receiveShadow>
        <boxGeometry args={[backRightLen, WALL_H, 0.3]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      {/* 门顶横梁 */}
      <mesh position={[lintelCenter, lintelY, BACK_Z]} receiveShadow>
        <boxGeometry args={[lintelLen, lintelH, 0.3]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      {/* 门洞金色边框 */}
      <mesh position={[DOOR_X_LEFT, DOOR_H / 2, BACK_Z + 0.02]}>
        <boxGeometry args={[0.08, DOOR_H, 0.1]} />
        <meshStandardMaterial color={DOOR_FRAME_COLOR} roughness={0.7} metalness={0.15} />
      </mesh>
      <mesh position={[DOOR_X_RIGHT, DOOR_H / 2, BACK_Z + 0.02]}>
        <boxGeometry args={[0.08, DOOR_H, 0.1]} />
        <meshStandardMaterial color={DOOR_FRAME_COLOR} roughness={0.7} metalness={0.15} />
      </mesh>
      <mesh position={[lintelCenter, DOOR_H, BACK_Z + 0.02]}>
        <boxGeometry args={[lintelLen, 0.08, 0.1]} />
        <meshStandardMaterial color={DOOR_FRAME_COLOR} roughness={0.7} metalness={0.15} />
      </mesh>
      {/* 门洞内深色底（表现"后厨在里面"） */}
      <mesh position={[lintelCenter, DOOR_H / 2, BACK_Z - 0.1]}>
        <boxGeometry args={[lintelLen - 0.1, DOOR_H - 0.05, 0.02]} />
        <meshStandardMaterial color="#2D2520" roughness={1} />
      </mesh>
      {/* 门洞上方招牌：后厨 */}
      <mesh position={[lintelCenter, DOOR_H + 0.35, BACK_Z + 0.18]}>
        <planeGeometry args={[1.6, 0.4]} />
        <meshStandardMaterial color="#3D405B" roughness={0.7} />
      </mesh>
    </group>
  );
};

// 墙边装饰 + 后厨道具
const RoomDecorations = () => (
  <group>
    {/* === 左墙边装饰（x 约 -11.5 到 -10，靠近墙） === */}
    <Potted position={[-11.3, 0, -5]} scale={1.1} />
    <Shelf position={[-11.5, 0, -1]} rotation={[0, Math.PI / 2, 0]} />
    <FloorVase position={[-11.3, 0, 2.5]} color="#B07A52" />
    <Potted position={[-11.3, 0, 6]} scale={0.9} leafColor="#6DA982" />
    <Sofa position={[-10, 0, 8.5]} rotation={[0, Math.PI / 2, 0]} color="#7D4E3C" />

    {/* === 右墙边装饰（x 约 +10 到 +11.5） === */}
    <Potted position={[11.3, 0, -5]} scale={1.1} leafColor="#6DA982" />
    <Shelf position={[11.5, 0, -1]} rotation={[0, -Math.PI / 2, 0]} />
    <FloorVase position={[11.3, 0, 2.5]} color="#C0926E" />
    <Potted position={[11.3, 0, 6]} scale={0.9} />
    <Sofa position={[10, 0, 8.5]} rotation={[0, -Math.PI / 2, 0]} color="#8B5A3C" />

    {/* === 后厨桌面道具（柜台顶部 y≈1，z≈-6.9） === */}
    {/* 左柜台：微波炉 + 菜板 */}
    <Microwave position={[-9.5, 1.3, -6.9]} />
    <CuttingBoard position={[-6.2, 1.05, -6.9]} rotation={[0, 0.1, 0]} />
    {/* 中柜台：炒锅 + 菜板 */}
    <Pot position={[-1.6, 1.12, -6.9]} />
    <CuttingBoard position={[1.6, 1.05, -6.9]} rotation={[0, -0.05, 0]} />
    {/* 右柜台：微波炉 + 炒锅 */}
    <Microwave position={[6.2, 1.3, -6.9]} />
    <Pot position={[9.5, 1.12, -6.9]} />

    {/* === 后墙（z=-10）沿线装饰：冰箱 / 壁挂橱柜 / 碗架 / 厨具架 / 落地橱柜 + 平底锅 + 高压锅 + 食材 === */}
    {/* 壁挂橱柜（吊柜）：悬挂在后墙上高处 y=3.3 */}
    <WallCabinet position={[-8, 3.3, -9.75]} width={5.5} doorCount={4} color="#A06A48" />
    <WallCabinet position={[-1, 3.3, -9.75]} width={5} doorCount={4} color="#8B5A3C" />
    <WallCabinet position={[5, 3.3, -9.75]} width={4} doorCount={3} color="#A06A48" />

    {/* 两个双开门冰箱：靠后墙，并排 */}
    <Fridge position={[-12, 0, -9.3]} color="#E8E4DC" />
    <Fridge position={[-10, 0, -9.3]} color="#DCD6CA" />

    {/* 碗架：立在后墙边 */}
    <DishRack position={[6.8, 0, -9.3]} />

    {/* 厨具架（挂在墙面，y=2.2） */}
    <UtensilRack position={[-4, 2.4, -9.75]} width={2.8} />
    <UtensilRack position={[1.5, 2.4, -9.75]} width={2.4} />

    {/* 落地橱柜 1（中左段）+ 台面上的食材/平底锅/高压锅 */}
    <BaseCabinet position={[-6, 0, -9.4]} width={5} doorCount={3} color="#8B5A3C" />
    {/* 台面 y=0.93，物品放 y≈1.0 */}
    <FryPan position={[-7.5, 1.02, -9.4]} rotation={[0, 0.3, 0]} />
    <PressureCooker position={[-5.5, 1.15, -9.4]} />
    <Cabbage position={[-4.2, 1.11, -9.4]} />
    <Cabbage position={[-3.85, 1.11, -9.55]} />

    {/* 落地橱柜 2（中右段）+ 台面上的食材 */}
    <BaseCabinet position={[-0.5, 0, -9.4]} width={4} doorCount={3} color="#A06A48" />
    <Tomato position={[-1.8, 1.07, -9.4]} />
    <Tomato position={[-1.5, 1.07, -9.55]} />
    <Tomato position={[-1.2, 1.07, -9.38]} />
    <Chicken position={[0.2, 0.99, -9.4]} rotation={[0, 0.2, 0]} />
    <Chicken position={[0.75, 0.99, -9.45]} rotation={[0, -0.1, 0]} />
    <CuttingBoard position={[1.3, 0.96, -9.4]} rotation={[0, 0.15, 0]} />

    {/* 落地橱柜 3（右段，门洞左侧，拉长） + 台面炒锅 */}
    <BaseCabinet position={[4.2, 0, -9.4]} width={4.4} doorCount={3} color="#8B5A3C" />
    <Pot position={[3, 1.02, -9.4]} />
    <FryPan position={[4.5, 1.02, -9.4]} rotation={[0, -0.2, 0]} />
    <PressureCooker position={[5.8, 1.15, -9.4]} />
    <Cabbage position={[6.5, 1.11, -9.4]} />
    <Tomato position={[6.9, 1.07, -9.5]} />

    {/* 靠门洞左侧（x=7.8）再放一个矮柜 + 碗架 */}
    <BaseCabinet position={[8.3, 0, -9.4]} width={2.6} doorCount={2} color="#A06A48" />
    <DishRack position={[9.3, 0, -9.3]} />

    {/* 门洞正上方的吊柜补充（x=6.5~9.5） */}
    <WallCabinet position={[8, 3.3, -9.75]} width={3.2} doorCount={3} color="#8B5A3C" />
  </group>
);

// ----------------------------------------------------------------------------
// 场景主逻辑
// ----------------------------------------------------------------------------
const SceneContent: React.FC<SceneContentProps> = ({ stats, onEndDay, onReportUpdate, onTimeUpdate, isPaused, onTogglePause, activeVIPIntro, onShowVIP }) => {
  const playerRef = useRef<THREE.Group>(null);
  const playerLogicalPos = useRef(new THREE.Vector3(0, 0, 0));
  const playerVelocity = useRef(new THREE.Vector3(0, 0, 0));
  const playerStamina = useRef(100);
  const [staminaState, setStaminaState] = useState(100);
  const [isPlayerMoving, setIsPlayerMoving] = useState(false);
  
  const lookAtTarget = useRef(new THREE.Vector3(0, 0, 0));

  const [heldItem, setHeldItem] = useState<FoodType | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackInstance[]>([]);
  const [timeLeft, setTimeInternal] = useState(DAY_DURATION);

  const chefPositions: [number, number, number][] = [
    [-5, 0, -8], 
    [0, 0, -8], 
    [5, 0, -8],  
  ];

  const reportRef = useRef<DailyReport>({ earned: 0, served: 0, failed: 0, wageExpense: 0, strikeCount: 0 });
  
  const hiredChefs = useMemo(() => stats.hiredStaff.filter(s => s.role === StaffRole.CHEF), [stats.hiredStaff]);
  const hiredWaiters = useMemo(() => stats.hiredStaff.filter(s => s.role === StaffRole.WAITER), [stats.hiredStaff]);

  const kitchenStates = useRef<Record<string, KitchenState>>({});
  const [kitchenUI, setKitchenUI] = useState<Record<string, KitchenState>>({});
  const [waiterStates, setWaiterStates] = useState<Record<string, { pos: [number, number, number], held: FoodType | null, isMoving: boolean }>>({});

  const seats = useMemo(() => {
    const s: Seat[] = [];
    for (let i = 0; i < stats.tablesUnlocked; i++) {
      const x = (i % 2 === 0 ? -3 : 3);
      const z = -3 + Math.floor(i / 2) * 5;
      s.push({ id: `seat-${i}`, position: [x, 0, z], isOccupied: false, customerId: null });
    }
    return s;
  }, [stats.tablesUnlocked]);

  const keys = useRef<Record<string, boolean>>({});
  const nextSpawnTime = useRef(2);
  // 贵宾上次出现的 gameTime（用于 20 秒冷却）；-Infinity 确保第一次可以正常出现
  const lastVipSpawnTime = useRef(-Infinity);
  const gameTime = useRef(0);
  const lastInteractTime = useRef(0);

  useEffect(() => {
    const ks: Record<string, KitchenState> = {};
    hiredChefs.forEach(chef => {
      ks[chef.id] = { id: chef.id, isCooking: false, currentDish: null, progress: 0, readyDish: null };
    });
    kitchenStates.current = ks;
    setKitchenUI(ks);

    const ws: Record<string, { pos: [number, number, number], held: FoodType | null, isMoving: boolean }> = {};
    hiredWaiters.forEach((waiter, idx) => {
      ws[waiter.id] = { pos: [8 + idx, 0, -5], held: null, isMoving: false };
    });
    setWaiterStates(ws);
  }, []);

  useEffect(() => {
    const ks = { ...kitchenStates.current };
    hiredChefs.forEach((chef) => {
      if (!ks[chef.id]) {
        ks[chef.id] = { id: chef.id, isCooking: false, currentDish: null, progress: 0, readyDish: null };
      }
    });
    Object.keys(ks).forEach(id => {
      if (!hiredChefs.some(c => c.id === id)) delete ks[id];
    });
    kitchenStates.current = ks;
    setKitchenUI({ ...ks });
  }, [hiredChefs]);

  const triggerFeedback = (position: [number, number, number], type: FeedbackType) => {
    setFeedbacks(prev => [...prev, { id: Math.random().toString(36).substr(2, 9), type, position: [...position], createdAt: Date.now() }]);
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => { 
      keys.current[e.code] = true; 
      if (e.code === 'Escape') onTogglePause(); 
    };
    const up = (e: KeyboardEvent) => keys.current[e.code] = false;
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { 
      window.removeEventListener('keydown', down); 
      window.removeEventListener('keyup', up); 
    };
  }, [onTogglePause]);

  const checkCollision = (pos: THREE.Vector3) => {
    if (pos.z < -6.5 && pos.z > -10.5) {
       if (pos.x > -11.5 && pos.x < 11.5) return true;
    }
    for (let i = 0; i < stats.tablesUnlocked; i++) {
        const tx = (i % 2 === 0 ? -3 : 3);
        const tz = -3 + Math.floor(i / 2) * 5;
        const dx = Math.abs(pos.x - tx);
        const dz = Math.abs(pos.z - tz);
        if (dx < 1.3 && dz < 1.3) return true;
    }
    if (Math.abs(pos.x) > 18 || Math.abs(pos.z) > 18) return true;
    return false;
  };

  useFrame((state, delta) => {
    // Always update camera position and lookAt, even when paused
    const CAMERA_OFFSET_Y = 22;
    const CAMERA_OFFSET_Z = 16;
    const CAMERA_SMOOTHING = 5.0; 

    const desiredCameraX = playerLogicalPos.current.x;
    const desiredCameraY = CAMERA_OFFSET_Y;
    const desiredCameraZ = playerLogicalPos.current.z + CAMERA_OFFSET_Z;

    const alpha = 1.0 - Math.exp(-CAMERA_SMOOTHING * delta);
    state.camera.position.x += (desiredCameraX - state.camera.position.x) * alpha;
    state.camera.position.y += (desiredCameraY - state.camera.position.y) * alpha;
    state.camera.position.z += (desiredCameraZ - state.camera.position.z) * alpha;

    lookAtTarget.current.lerp(playerLogicalPos.current, alpha);
    state.camera.lookAt(lookAtTarget.current);

    if (timeLeft <= 0 || isPaused || activeVIPIntro) return;
    
    gameTime.current += delta;
    const newTime = Math.max(0, timeLeft - delta);
    if (Math.ceil(newTime) !== Math.ceil(timeLeft)) onTimeUpdate(Math.ceil(newTime));
    setTimeInternal(newTime);

    if (newTime <= 0) { onEndDay(reportRef.current); return; }

    const isShiftPressed = keys.current['ShiftLeft'] || keys.current['ShiftRight'];
    const canBoost = isShiftPressed && playerStamina.current > 0;
    
    const boostMultiplier = canBoost ? 1.8 : 1.0;
    const ACCEL = 80 * boostMultiplier;
    const FRICTION = 12; 
    
    const inputDir = new THREE.Vector3(0, 0, 0);
    if (keys.current['KeyW'] || keys.current['ArrowUp']) inputDir.z -= 1;
    if (keys.current['KeyS'] || keys.current['ArrowDown']) inputDir.z += 1;
    if (keys.current['KeyA'] || keys.current['ArrowLeft']) inputDir.x -= 1;
    if (keys.current['KeyD'] || keys.current['ArrowRight']) inputDir.x += 1;

    if (inputDir.length() > 0) inputDir.normalize();

    const isMoving = inputDir.length() > 0;
    setIsPlayerMoving(isMoving);

    if (isMoving && canBoost) {
      playerStamina.current = Math.max(0, playerStamina.current - delta * 35);
    } else {
      playerStamina.current = Math.min(100, playerStamina.current + delta * 15);
    }
    if (state.clock.elapsedTime % 0.05 < 0.01) setStaminaState(playerStamina.current);

    playerVelocity.current.x += inputDir.x * ACCEL * delta;
    playerVelocity.current.z += inputDir.z * ACCEL * delta;
    playerVelocity.current.x -= playerVelocity.current.x * FRICTION * delta;
    playerVelocity.current.z -= playerVelocity.current.z * FRICTION * delta;

    const nextX = playerLogicalPos.current.x + playerVelocity.current.x * delta;
    const nextZ = playerLogicalPos.current.z + playerVelocity.current.z * delta;

    const testX = new THREE.Vector3(nextX, 0, playerLogicalPos.current.z);
    if (!checkCollision(testX)) playerLogicalPos.current.x = nextX;
    else playerVelocity.current.x *= 0.5; 

    const testZ = new THREE.Vector3(playerLogicalPos.current.x, 0, nextZ);
    if (!checkCollision(testZ)) playerLogicalPos.current.z = nextZ;
    else playerVelocity.current.z *= 0.5;

    if (playerRef.current) {
      playerRef.current.position.copy(playerLogicalPos.current);
      const visuals = playerRef.current.getObjectByName('visuals');
      if (visuals && isMoving) {
        const targetRotation = Math.atan2(inputDir.x, inputDir.z);
        let diff = targetRotation - visuals.rotation.y;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        visuals.rotation.y += diff * 15 * delta;
      }
    }

    const ks = kitchenStates.current;
    let kitchenChanged = false;
    Object.keys(ks).forEach((id) => {
      const k = ks[id];
      const chef = hiredChefs.find(c => c.id === id);
      if (!chef || chef.isOnStrike) return;

      if (!k.isCooking && !k.readyDish) {
        const recipes = stats.recipesUnlocked.length > 0 ? stats.recipesUnlocked : [FoodType.BURGER];
        k.isCooking = true;
        k.currentDish = recipes[Math.floor(Math.random() * recipes.length)];
        k.progress = 0;
        kitchenChanged = true;
      } else if (k.isCooking) {
        const cookSpeed = chef.cookingSpeed || 1.0;
        k.progress += (delta / 5) * cookSpeed;
        if (k.progress >= 1) { 
          k.isCooking = false; k.readyDish = k.currentDish; k.currentDish = null; k.progress = 1; 
        }
        kitchenChanged = true;
      }
    });
    if (kitchenChanged) setKitchenUI({ ...ks });

    setWaiterStates(prev => {
      const next = { ...prev };
      let changed = false;
      hiredWaiters.forEach(w => {
        if (w.isOnStrike) return;
        const wState = next[w.id];
        if (!wState) return;

        const currentPos = new THREE.Vector3(...wState.pos);
        const wSpeed = (w.moveSpeed || 4) * delta;

        if (!wState.held) {
          let targetKitchenId = Object.keys(ks).find(id => ks[id].readyDish);
          if (targetKitchenId) {
            const kitchenIdx = hiredChefs.findIndex(c => c.id === targetKitchenId);
            const kPosArr = chefPositions[kitchenIdx];
            const kPos = new THREE.Vector3(kPosArr[0], 0, kPosArr[2] + 1.2);
            
            if (currentPos.distanceTo(kPos) < 0.5) {
              wState.held = ks[targetKitchenId].readyDish;
              ks[targetKitchenId].readyDish = null; 
              wState.isMoving = false;
              setKitchenUI({...ks}); 
              changed = true;
            } else {
              currentPos.add(kPos.sub(currentPos).normalize().multiplyScalar(wSpeed));
              wState.pos = [currentPos.x, currentPos.y, currentPos.z];
              wState.isMoving = true;
              changed = true;
            }
          } else {
            wState.isMoving = false;
            changed = true;
          }
        } else {
          const targetCustomer = customers.find(c => c.status === 'WAITING_FOR_FOOD' && c.order === wState.held);
          if (targetCustomer) {
            const cPos = new THREE.Vector3(...targetCustomer.position);
            if (currentPos.distanceTo(cPos) < 1.0) {
              const servedId = targetCustomer.id;
              setCustomers(curr => curr.map(cust => {
                if (cust.id === servedId && cust.status === 'WAITING_FOR_FOOD') {
                   return { ...cust, isBeingServedByStaff: true };
                }
                return cust;
              }));
              wState.held = null;
              wState.isMoving = false;
              changed = true;
            } else {
              currentPos.add(cPos.sub(currentPos).normalize().multiplyScalar(wSpeed));
              wState.pos = [currentPos.x, currentPos.y, currentPos.z];
              wState.isMoving = true;
              changed = true;
            }
          } else {
            wState.isMoving = false;
            changed = true;
          }
        }
      });
      return changed ? next : prev;
    });

    if (keys.current['Space'] && state.clock.elapsedTime - lastInteractTime.current > 0.2) {
      lastInteractTime.current = state.clock.elapsedTime;
      if (!heldItem) {
        let pickedUp = false;
        for (let i = 0; i < hiredChefs.length; i++) {
          const chef = hiredChefs[i];
          const kPos = new THREE.Vector3(...chefPositions[i]).add(new THREE.Vector3(0, 0, 1.2));
          if (playerLogicalPos.current.distanceTo(kPos) < 2.5) {
            const pk = ks[chef.id];
            if (pk && pk.readyDish) {
              setHeldItem(pk.readyDish);
              pk.readyDish = null;
              setKitchenUI({ ...ks });
              playPickupSfx();
              pickedUp = true;
              break;
            }
          }
        }
        // 不发错误音：空手按 Space 未取到菜时不触发（则不属于“手里有菜还去取”场景）
        void pickedUp;
      } else {
        // 手里已经有菜时，如果还靠近厉菜完成的厨师按 Space 想再拿一份 → 视为错误取菜
        for (let i = 0; i < hiredChefs.length; i++) {
          const chef = hiredChefs[i];
          const kPos = new THREE.Vector3(...chefPositions[i]).add(new THREE.Vector3(0, 0, 1.2));
          if (playerLogicalPos.current.distanceTo(kPos) < 2.5) {
            const pk = ks[chef.id];
            if (pk && pk.readyDish) {
              playErrorSfx();
              break;
            }
          }
        }
      }

      setCustomers(prev => {
        const next = [...prev];
        let updated = false;
        for (let i = 0; i < next.length; i++) {
          const c = next[i];
          if (playerLogicalPos.current.distanceTo(new THREE.Vector3(...c.position)) < 2.8 && c.status === 'WAITING_FOR_FOOD') {
            if (heldItem === c.order) {
              next[i] = { ...c, status: 'EATING', patience: c.maxPatience };
              setHeldItem(null);
              const multiplier = c.type === CustomerType.VIP ? (c.vipProfile?.tipMultiplier || 3) : 1;
              reportRef.current.earned += FOOD_DATA[c.order!].price * multiplier;
              reportRef.current.served++;
              updated = true;
              triggerFeedback(c.position, c.type === CustomerType.VIP ? FeedbackType.VIP_SUCCESS : FeedbackType.SUCCESS);
              playPickupSfx();
              setTimeout(() => setCustomers(curr => curr.map(cust => cust.id === c.id ? { ...cust, status: 'LEAVING' } : cust)), 3000);
              break;
            } else if (heldItem) {
              next[i] = { ...c, patience: c.patience - 5 };
              triggerFeedback(c.position, FeedbackType.WRONG_DISH);
              playErrorSfx();
            }
          }
        }
        if (updated) onReportUpdate(reportRef.current);
        return next;
      });
    }

    if (keys.current['KeyX'] && heldItem) setHeldItem(null);

    setCustomers(prev => {
      const next: Customer[] = [];
      let updatedReport = false;
      prev.forEach(c => {
        let { position, status, patience, targetSeatId, isBeingServedByStaff } = c;
        const cPos = new THREE.Vector3(...position);
        if (status === 'ENTERING') {
          const seat = seats.find(s => s.id === targetSeatId);
          if (seat) {
            const target = new THREE.Vector3(seat.position[0], 0, seat.position[2] + 1.1);
            if (cPos.distanceTo(target) < 0.1) status = 'WAITING_FOR_FOOD';
            else cPos.add(target.sub(cPos).normalize().multiplyScalar(4 * delta));
          }
        } else if (status === 'WAITING_FOR_FOOD') {
          if (isBeingServedByStaff) {
             status = 'EATING';
             patience = c.maxPatience;
             const multiplier = c.type === CustomerType.VIP ? (c.vipProfile?.tipMultiplier || 3) : 1;
             reportRef.current.earned += FOOD_DATA[c.order!].price * multiplier;
             reportRef.current.served++;
             updatedReport = true;
             triggerFeedback(c.position, c.type === CustomerType.VIP ? FeedbackType.VIP_SUCCESS : FeedbackType.SUCCESS);
             setTimeout(() => setCustomers(curr => curr.map(cust => cust.id === c.id ? { ...cust, status: 'LEAVING' } : cust)), 3000);
             isBeingServedByStaff = false;
          } else {
             const decayRate = (c.type === CustomerType.VIP && c.vipProfile?.patienceMultiplier && c.vipProfile.patienceMultiplier > 1) ? c.vipProfile.patienceMultiplier : 1.0;
             patience -= delta * decayRate;
             if (patience <= 0) {
               status = 'LEAVING';
               reportRef.current.failed++;
               updatedReport = true;
               triggerFeedback(c.position, FeedbackType.ANGRY);
             }
          }
        } else if (status === 'LEAVING') {
          const target = new THREE.Vector3(0, 0, 10);
          if (cPos.distanceTo(target) < 0.2) return;
          cPos.add(target.sub(cPos).normalize().multiplyScalar(5 * delta));
        }
        next.push({ ...c, status, patience, position: [cPos.x, cPos.y, cPos.z], isBeingServedByStaff });
      });
      if (updatedReport) onReportUpdate(reportRef.current);
      return next;
    });

    if (gameTime.current > nextSpawnTime.current && timeLeft > 10) {
      const openSeat = seats.find(s => !customers.some(c => c.targetSeatId === s.id && c.status !== 'LEAVING'));
      if (openSeat) {
        // 贵宾冷却：距离上次贵宾出现至少 20 秒才允许再次触发
        const vipCooldownOK = gameTime.current - lastVipSpawnTime.current >= 20;
        const isVIP = vipCooldownOK && Math.random() < 0.2;
        let selectedVIP: VIPProfile | undefined = undefined;
        if (isVIP) {
          selectedVIP = VIP_PROFILES[Math.floor(Math.random() * VIP_PROFILES.length)];
          onShowVIP(selectedVIP);
          playVipSfx();
          lastVipSpawnTime.current = gameTime.current;
        }
        const recipes = stats.recipesUnlocked;
        const newCust: Customer = {
          id: Math.random().toString(36).substr(2, 9),
          type: isVIP ? CustomerType.VIP : CustomerType.NORMAL,
          vipProfile: selectedVIP,
          targetSeatId: openSeat.id,
          status: 'ENTERING',
          patience: BASE_PATIENCE * (1 + stats.decorLevel * 0.1) * (isVIP ? (selectedVIP?.patienceMultiplier || 1) : 1),
          maxPatience: BASE_PATIENCE * (1 + stats.decorLevel * 0.1) * (isVIP ? (selectedVIP?.patienceMultiplier || 1) : 1),
          order: recipes[Math.floor(Math.random() * recipes.length)],
          position: [0, 0, 12],
          startTime: gameTime.current
        };
        setCustomers(p => [...p, newCust]);
        nextSpawnTime.current = gameTime.current + (4 + Math.random() * 4);
      }
    }
  });

  return (
    <>
      <StaffNPC 
        ref={playerRef}
        staff={{ id: 'player', name: '店长', isOnStrike: false }} 
        role="PLAYER" 
        heldItem={heldItem} 
        isPaused={isPaused} 
        stamina={staminaState}
        isMoving={isPlayerMoving}
      />
      
      {hiredChefs.map((chef, idx) => {
        const counterZ = chefPositions[idx][2] + 1.1;
        const kPosInteraction = new THREE.Vector3(chefPositions[idx][0], 0, counterZ);
        const isNear = playerLogicalPos.current.distanceTo(kPosInteraction) < 2.5;
        
        return (
          <React.Fragment key={chef.id}>
             <StaffNPC 
              staff={chef} 
              role={StaffRole.CHEF} 
              position={chefPositions[idx]} 
              heldItem={null} 
              kitchen={kitchenUI[chef.id]} 
              isPaused={isPaused} 
              showInteractPrompt={isNear && !heldItem}
              isMoving={false}
            />
            {/* 粉色小柜台（KitchenCounterModel）已移除，由 3 张银桌子起到交付/操作台视觉作用 */}
          </React.Fragment>
        );
      })}

      {hiredWaiters.map((waiter) => (
        <StaffNPC 
          key={waiter.id} 
          staff={waiter} 
          role={StaffRole.WAITER} 
          position={waiterStates[waiter.id]?.pos || [0,0,0]} 
          heldItem={waiterStates[waiter.id]?.held || null} 
          isPaused={isPaused} 
          isMoving={waiterStates[waiter.id]?.isMoving}
        />
      ))}

      {customers.map(c => {
        const isVIP = c.type === CustomerType.VIP;
        const customerPalette = ['#E07A5F', '#81B29A', '#F2CC8F', '#6A4C93', '#2A9D8F', '#E76F51', '#457B9D', '#C94B4B', '#9B5DE5', '#00BBF9'];
        const cHash = c.id.split('').reduce((a, ch) => ((a * 31 + ch.charCodeAt(0)) | 0), 0);
        const color = isVIP ? (c.vipProfile?.color || "#fbbf24") : customerPalette[Math.abs(cHash) % customerPalette.length];
        const distToPlayer = playerLogicalPos.current.distanceTo(new THREE.Vector3(...c.position));
        const showInteractPrompt = distToPlayer < 3.0 && c.status === 'WAITING_FOR_FOOD' && heldItem === c.order;
        const isMoving = c.status === 'ENTERING' || c.status === 'LEAVING';

        // 就座状态（WAITING_FOR_FOOD / EATING）：顾客应背对玩家相机、面向桌子（-Z 方向）
        // CharacterModel 默认正面朝向 +Z（面向相机），所以就座时需要旋转 180° 背对相机
        // ENTERING / LEAVING：保持默认朝向（面向 +Z，便于进店/离店动画观感）
        const isSeated = c.status === 'WAITING_FOR_FOOD' || c.status === 'EATING';
        const customerYRot = isSeated ? Math.PI : 0;

        return (
          <group key={c.id} position={c.position} rotation={[0, customerYRot, 0]}>
             <CharacterModel 
                color={color} 
                role="CUSTOMER" 
                isMoving={isMoving} 
                speedMultiplier={1}
                seed={c.id}
              />
            {c.status === 'WAITING_FOR_FOOD' && !isPaused && !activeVIPIntro && (
              <Html position={[0, 4.2, 0]} center zIndexRange={[5, 20]}>
                <div className="flex flex-col items-center pointer-events-none scale-110 whitespace-nowrap">
                  {showInteractPrompt && (
                    <div className="absolute -top-14 bg-orange-500 text-white px-5 py-2 rounded-xl font-game text-sm border-2 border-white shadow-xl animate-pulse mb-3">
                       [空格] 上菜
                    </div>
                  )}
                  {(() => {
                    const bubbleBg =
                      c.order === FoodType.DRINK || c.order === FoodType.BURGER
                        ? '/UI/hud/xuqiu01.png'
                        : c.order === FoodType.RAMEN || c.order === FoodType.SUSHI || c.order === FoodType.PIZZA
                        ? '/UI/hud/xuqiu02.png'
                        : '/UI/hud/xuqiu03.png';
                    return (
                      <div
                        className="relative flex items-center justify-center animate-soft-bounce"
                        style={{
                          width: 94,
                          height: 91,
                          backgroundImage: `url('${bubbleBg}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        <div style={{ transform: 'scale(0.75)', marginTop: -4 }}>
                          {FOOD_ICONS[c.order!]}
                        </div>
                      </div>
                    );
                  })()}
                  <div className="w-20 h-2.5 bg-black/40 rounded-full mt-5 overflow-hidden border border-white/20">
                    <div className={`h-full transition-all duration-300 ${c.patience/c.maxPatience < 0.3 ? 'bg-red-500 animate-pulse' : 'bg-green-500'}`} style={{ width: `${(c.patience/c.maxPatience)*100}%` }} />
                  </div>
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {feedbacks.map(f => <FeedbackBubble key={f.id} feedback={f} onComplete={id => setFeedbacks(p => p.filter(x => x.id !== id))} />)}
      
      <RestaurantFloor />
      <RoomWalls />
      <RoomDecorations />

      {/* 厨师长条操作台 - 左右并排 3 张，每张 X 宽 ≈ 7.33，间距 0.1m，Z=-6.9（与粉色小柜台之前的位置一致，即厨师前方 1.1m） */}
      {/* 左 x = -7.43（7.33 + 0.1 间距） */}
      <group position={[-7.43, 0, -6.9]}>
        <Suspense fallback={
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[7.33, 1, 1.0]} />
            <meshStandardMaterial color="#fcd5ce" metalness={0.1} roughness={0.5} />
          </mesh>
        }>
          <ChefCounterModel />
        </Suspense>
      </group>
      {/* 中 x = 0 */}
      <group position={[0, 0, -6.9]}>
        <Suspense fallback={
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[7.33, 1, 1.0]} />
            <meshStandardMaterial color="#fcd5ce" metalness={0.1} roughness={0.5} />
          </mesh>
        }>
          <ChefCounterModel />
        </Suspense>
      </group>
      {/* 右 x = +7.43 */}
      <group position={[7.43, 0, -6.9]}>
        <Suspense fallback={
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[7.33, 1, 1.0]} />
            <meshStandardMaterial color="#fcd5ce" metalness={0.1} roughness={0.5} />
          </mesh>
        }>
          <ChefCounterModel />
        </Suspense>
      </group>

      {Array.from({ length: stats.tablesUnlocked }).map((_, i) => {
        const x = (i % 2 === 0 ? -3 : 3);
        const z = -3 + Math.floor(i / 2) * 5;
        return (
          <group key={i} position={[x, 0, z]}>
            {/* Table - GLB Model (餐桌模型-方) */}
            <Suspense fallback={
              <mesh position={[0, 0.5, 0]} castShadow>
                <boxGeometry args={[1.8, 1, 1.8]} />
                <meshStandardMaterial color="#2d2d2d" roughness={0.5} metalness={0.8} />
              </mesh>
            }>
              <TableModel />
            </Suspense>

            {/* 餐桌顶面贴图（woof_01.png）- 铺在桌面上方，作为"桌布" */}
            <Suspense fallback={null}>
              <TableTopOverlay />
            </Suspense>
            
            {/* Chairs - 扁圆柱座面 + 4 根圆柱脚 + 底部镂空圈（颜色 #997867） */}
            <group position={[0, 0, 1.7]}>
              {/* 扁圆柱座面 */}
              <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.42, 0.42, 0.1, 24]} />
                <meshStandardMaterial color="#997867" roughness={0.5} />
              </mesh>
              {/* 4 根圆柱脚（略微向外张开） */}
              {[
                [ 0.28, 0,  0.28],
                [-0.28, 0,  0.28],
                [ 0.28, 0, -0.28],
                [-0.28, 0, -0.28],
              ].map((p, idx) => (
                <mesh key={idx} position={[p[0], 0.35, p[2]]} castShadow>
                  <cylinderGeometry args={[0.045, 0.045, 0.7, 12]} />
                  <meshStandardMaterial color="#997867" roughness={0.5} />
                </mesh>
              ))}
              {/* 底部镂空圈（与扁圆柱座面同等大小，使用圆环 TorusGeometry 水平放置） */}
              <mesh position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.42, 0.028, 8, 32]} />
                <meshStandardMaterial color="#997867" roughness={0.5} />
              </mesh>
            </group>
          </group>
        );
      })}
    </>
  );
};

const GameWorld: React.FC<GameWorldProps> = (props) => {
  const [activeVIPIntro, setActiveVIPIntro] = useState<VIPProfile | null>(null);
  return (
    <div className="relative w-full h-full bg-[#121212] overflow-hidden">
      {activeVIPIntro && <VIPIntro vip={activeVIPIntro} onComplete={() => setActiveVIPIntro(null)} />}
      <Canvas 
        shadows 
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        dpr={[1, 2]}
        onCreated={(state) => {
          state.gl.shadowMap.type = THREE.PCFSoftShadowMap;
          state.gl.shadowMap.enabled = true;
        }}
      >
        <PerspectiveCamera makeDefault position={[0, 20, 16]} fov={35} />
        
        {/* Splatlands High-Contrast Lighting */}
        <ambientLight intensity={0.6} />
        <pointLight position={[10, 10, 10]} intensity={2.5} color="#E6FF00" castShadow />
        <pointLight position={[-10, 10, -10]} intensity={2.0} color="#603BFF" />
        
        <directionalLight 
          position={[5, 25, 5]} 
          intensity={2.0} 
          castShadow 
          color="#ffffff"
          shadow-mapSize={[2048, 2048]}
        />

        <Suspense fallback={<Html center><div className="font-game text-splat-yellow text-4xl animate-playful whitespace-nowrap graffiti-text bg-black/80 px-8 py-4 rounded-2xl border-4 border-splat-yellow shadow-2xl">正在进入极速上菜...</div></Html>}>
          <SceneContent {...props} activeVIPIntro={activeVIPIntro} onShowVIP={setActiveVIPIntro} />
        </Suspense>
      </Canvas>
    </div>
  );
};

export default GameWorld;
