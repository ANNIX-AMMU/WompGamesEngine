#ifndef WOMP_H
#define WOMP_H
#include <vulkan/vulkan.h>
#if defined(_WIN32)
# if defined(WOMP_BUILD)
#  define WOMP_API __declspec(dllexport)
# else
#  define WOMP_API __declspec(dllimport)
# endif
#else
# define WOMP_API
#endif
#ifdef __cplusplus
extern "C" {
#endif

typedef struct WompRenderer WompRenderer;

/* Target subpass must have one color attachment, a depth attachment and 1x MSAA. */
WOMP_API VkResult womp_create(VkDevice device, PFN_vkGetDeviceProcAddr get_proc,
    VkRenderPass pass, uint32_t subpass, WompRenderer **renderer);

/* Record inside the target subpass. MVP is a column-major Vulkan clip-space matrix. */
WOMP_API void womp_draw_cube(WompRenderer *renderer, VkCommandBuffer commands,
    VkExtent2D extent, const float mvp[16]);

/* Wait for the host's submissions that use the renderer before calling this. */
WOMP_API void womp_destroy(WompRenderer *renderer);
#ifdef __cplusplus
}
#endif
#endif
